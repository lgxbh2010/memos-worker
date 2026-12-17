import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Compass,
  Hash,
  Layers,
  LayoutGrid,
  List,
  RefreshCw,
} from 'lucide-react';
import type { Note, Stats, TagInfo, UserSettings } from '../types/memo';
import { api, UnauthorizedError } from '../lib/api';
import {
  applyAtmosphere,
  applyFontStyle,
  cycleFontStyle,
  getAtmosphere,
  getFontStyle,
  getLastLightAtmosphere,
  type AtmosphereId,
  type FontStyle,
  type ResolvedTheme,
} from '../lib/theme';
import { extractPreviewSnippet } from '../lib/markdown';
import { classifyNote, KIND_LABELS, type NoteCardKind } from '../lib/noteClassifier';
import { formatCardTime } from '../lib/time';
import { LoginView } from '../components/LoginView';
import { TopNavbar, type NavView } from '../components/TopNavbar';
import { JournalComposer } from '../components/JournalComposer';
import { JournalCard } from '../components/JournalCard';
import { JournalListRow } from '../components/JournalListRow';
import { ReaderSheetModal } from '../components/ReaderSheetModal';
import { CommandPalette } from '../components/CommandPalette';
import { AttachmentsView } from '../components/AttachmentsView';
import { Lightbox } from '../components/Lightbox';
import { ShareModal } from '../components/ShareModal';
import { SettingsModal } from '../components/SettingsModal';
import { ToastStack, type ToastItem } from '../components/Toast';

const KIND_ORDER: NoteCardKind[] = ['bookmark', 'vault', 'file', 'article', 'quote', 'note'];
const VIEW_MODE_KEY = 'memos-view-mode-v8';

function estimateCardWeight(note: Note): number {
  const c = classifyNote(note);
  if (c.kind === 'vault') return 145 + c.fields.length * 40;
  if (c.kind === 'bookmark') return 160 + (c.description ? 32 : 0) + c.fields.length * 36;
  if (c.kind === 'file') return 138 + c.files.length * 60;
  if (c.kind === 'article') return 250;
  if (c.kind === 'quote') return 140;
  const lineBreaks = (note.content.match(/\n/g) || []).length;
  const bodyLen = Math.min(note.content.length, 520);
  const imgCount = (note.content.match(/!\[[^\]]*\]\(/g) || []).length;
  return 115 + bodyLen * 0.4 + lineBreaks * 15 + imgCount * 140 + c.files.length * 36;
}

export const MainApp: React.FC = () => {
  const [authState, setAuthState] = useState<'checking' | 'authed' | 'unauthed'>('checking');
  const [notes, setNotes] = useState<Note[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingNotes, setLoadingNotes] = useState(false);

  const [activeView, setActiveView] = useState<NavView>('all');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [activeKind, setActiveKind] = useState<NoteCardKind | 'all'>('all');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'gallery' | 'list'>(() =>
    localStorage.getItem(VIEW_MODE_KEY) === 'list' ? 'list' : 'gallery'
  );
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1920
  );

  const [readerState, setReaderState] = useState<{ noteId: number; edit: boolean } | null>(null);
  const [composerFocusTick, setComposerFocusTick] = useState(0);
  const [incomingClip, setIncomingClip] = useState<{ id: number; text: string } | null>(null);
  const [walkNoteId, setWalkNoteId] = useState<number | null>(null);

  const [stats, setStats] = useState<Stats | null>(null);
  const [tags, setTags] = useState<TagInfo[]>([]);
  const [settings, setSettings] = useState<UserSettings | null>(null);

  const [atmosphere, setAtmosphere] = useState<AtmosphereId>(() => getAtmosphere());
  const resolvedTheme: ResolvedTheme = atmosphere === 'midnight' ? 'dark' : 'light';
  const [fontStyle, setFontStyle] = useState<FontStyle>(() => getFontStyle());

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState<Note | null>(null);
  const [lightbox, setLightbox] = useState<{ images: string[]; index: number } | null>(null);
  const [mergeMode, setMergeMode] = useState(false);
  const [mergeIds, setMergeIds] = useState<number[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const toastSeq = useRef(1);

  const notify = useCallback((message: string, kind: 'info' | 'error' = 'info') => {
    const id = toastSeq.current++;
    setToasts((prev) => [...prev, { id, message, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
  }, []);

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (authState !== 'authed') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('clip') !== '1') return;

    const clipUrl = (params.get('url') || '').trim();
    const clipTitle = (params.get('title') || '').trim();
    const clipText = (params.get('text') || '').trim();

    const parts: string[] = [];
    if (clipUrl) parts.push(clipUrl);
    if (clipTitle) parts.push(clipTitle);
    if (clipText) {
      const quoted = clipText
        .split('\n')
        .map((l) => `> ${l}`)
        .join('\n');
      parts.push(quoted);
    }
    parts.push('#剪藏');

    setActiveView('all');
    setActiveTag(null);
    setActiveKind('all');
    setIncomingClip({ id: Date.now(), text: parts.join('\n\n') });
    window.history.replaceState({}, document.title, window.location.pathname);
    notify('已载入网页剪藏内容，确认后按 ⌘↵ 存入');
  }, [authState, notify]);

  const handleSelectAtmosphere = useCallback((id: AtmosphereId) => {
    const res = applyAtmosphere(id);
    setAtmosphere(res.atmosphere);
  }, []);

  const handleToggleTheme = useCallback(() => {
    const next: AtmosphereId =
      atmosphere === 'midnight' ? getLastLightAtmosphere() : 'midnight';
    handleSelectAtmosphere(next);
  }, [atmosphere, handleSelectAtmosphere]);

  const handleChangeViewMode = useCallback((mode: 'gallery' | 'list') => {
    localStorage.setItem(VIEW_MODE_KEY, mode);
    setViewMode(mode);
  }, []);

  const handleChangeFontStyle = useCallback((next: FontStyle) => {
    setFontStyle(applyFontStyle(next));
  }, []);

  const handleCycleFontStyle = useCallback(() => {
    handleChangeFontStyle(cycleFontStyle(fontStyle));
  }, [fontStyle, handleChangeFontStyle]);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (!trimmed) {
      setSearchQuery(null);
      return;
    }
    if (trimmed.length < 2) return;
    const t = window.setTimeout(() => {
      setSearchQuery(trimmed);
    }, 220);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (authState === 'authed') {
          setCmdOpen((v) => !v);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authState]);

  const loadMetadata = useCallback(async () => {
    try {
      const [s, t, cfg] = await Promise.all([
        api.getStats(),
        api.getTags(),
        api.getSettings(),
      ]);
      setStats(s);
      setTags(t);
      setSettings(cfg);
      setAuthState('authed');
      return true;
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        setAuthState('unauthed');
        return false;
      }
      notify(err instanceof Error ? err.message : '初始化数据失败', 'error');
      return false;
    }
  }, [notify]);

  const loadNotes = useCallback(
    async (targetPage: number, append: boolean) => {
      if (activeView === 'attachments') return;
      setLoadingNotes(true);
      try {
        const res = searchQuery
          ? await api.searchNotes({
              q: searchQuery,
              page: targetPage,
              tag: activeTag,
              favorites: activeView === 'favorites',
            })
          : await api.getNotes({
              page: targetPage,
              tag: activeTag,
              favorites: activeView === 'favorites',
              archived: activeView === 'archived',
            });

        setNotes((prev) => (append ? [...prev, ...res.notes] : res.notes));
        setHasMore(res.hasMore);
        setPage(targetPage);
      } catch (err) {
        if (err instanceof UnauthorizedError) {
          setAuthState('unauthed');
          return;
        }
        notify(err instanceof Error ? err.message : '加载画廊失败', 'error');
      } finally {
        setLoadingNotes(false);
      }
    },
    [activeView, activeTag, searchQuery, notify]
  );

  useEffect(() => {
    void loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    if (authState === 'authed' && activeView !== 'attachments') {
      void loadNotes(1, false);
    }
  }, [authState, activeView, activeTag, searchQuery, loadNotes]);

  const refreshSidebarStats = useCallback(async () => {
    try {
      const [s, t] = await Promise.all([api.getStats(), api.getTags()]);
      setStats(s);
      setTags(t);
    } catch {
      // ignore
    }
  }, []);

  const pickRandomWalk = useCallback(
    (excludeId?: number | null) => {
      if (notes.length === 0) {
        setWalkNoteId(null);
        return;
      }
      if (notes.length === 1) {
        setWalkNoteId(notes[0].id);
        return;
      }
      const candidates = notes.filter((n) => n.id !== excludeId);
      const chosen = candidates[Math.floor(Math.random() * candidates.length)] || notes[0];
      setWalkNoteId(chosen.id);
    },
    [notes]
  );

  useEffect(() => {
    if (notes.length > 0 && (!walkNoteId || !notes.some((n) => n.id === walkNoteId))) {
      const fallbackIdx = Math.min(notes.length - 1, Math.floor(notes.length / 2));
      setWalkNoteId(notes[fallbackIdx]?.id ?? notes[0].id);
    }
  }, [notes, walkNoteId]);

  const walkNote = useMemo(
    () => notes.find((n) => n.id === walkNoteId) ?? null,
    [notes, walkNoteId]
  );

  const handleToggleMergeSelect = (id: number) => {
    setMergeIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleMergeSelected = async () => {
    if (mergeIds.length !== 2) return;
    const [targetId, sourceId] = mergeIds;
    try {
      const merged = await api.mergeNotes(sourceId, targetId, true);
      setNotes((prev) =>
        prev.filter((n) => n.id !== sourceId).map((n) => (n.id === targetId ? merged : n))
      );
      setMergeIds([]);
      setMergeMode(false);
      notify(`已将 #${sourceId} 合并到 #${targetId}`);
      void refreshSidebarStats();
    } catch (err) {
      notify(err instanceof Error ? err.message : '合并失败', 'error');
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } finally {
      setAuthState('unauthed');
    }
  };

  const handleNoteCreated = useCallback(
    (created: Note) => {
      setNotes((prev) => {
        const pinned = prev.filter((n) => Boolean(n.is_pinned));
        const normal = prev.filter((n) => !Boolean(n.is_pinned));
        return [...pinned, created, ...normal];
      });
      setActiveKind('all');
      void refreshSidebarStats();
    },
    [refreshSidebarStats]
  );

  const handleNoteUpdated = useCallback(
    (updated: Note) => {
      setNotes((prev) => {
        const replaced = prev.map((n) => (n.id === updated.id ? updated : n));
        return [...replaced].sort((a, b) => {
          const pinDiff = Number(Boolean(b.is_pinned)) - Number(Boolean(a.is_pinned));
          if (pinDiff !== 0) return pinDiff;
          return b.updated_at - a.updated_at;
        });
      });
      void refreshSidebarStats();
    },
    [refreshSidebarStats]
  );

  const handleNoteDeleted = useCallback(
    (id: number) => {
      setNotes((prev) => prev.filter((n) => n.id !== id));
      setReaderState((cur) => (cur?.noteId === id ? null : cur));
      void refreshSidebarStats();
    },
    [refreshSidebarStats]
  );

  const searchedNotes = useMemo(() => {
    if (searchInput.trim().length === 1) {
      const q = searchInput.trim().toLowerCase();
      return notes.filter((n) => n.content.toLowerCase().includes(q));
    }
    return notes;
  }, [notes, searchInput]);

  const kindCounts = useMemo(() => {
    const counts: Partial<Record<NoteCardKind, number>> = {};
    for (const n of searchedNotes) {
      const k = classifyNote(n).kind;
      counts[k] = (counts[k] || 0) + 1;
    }
    return counts;
  }, [searchedNotes]);

  const visibleNotes = useMemo(() => {
    if (activeKind === 'all') return searchedNotes;
    return searchedNotes.filter((n) => classifyNote(n).kind === activeKind);
  }, [searchedNotes, activeKind]);

  const effectiveCols: 1 | 2 | 3 =
    viewportWidth < 860 ? 1 : viewportWidth < 1280 ? 2 : 3;

  const balancedColumns = useMemo(() => {
    const cols: Note[][] = Array.from({ length: effectiveCols }, () => []);
    const weights: number[] = Array(effectiveCols).fill(0);

    for (const note of visibleNotes) {
      let minIdx = 0;
      for (let i = 1; i < effectiveCols; i++) {
        if (weights[i] < weights[minIdx]) minIdx = i;
      }
      cols[minIdx].push(note);
      weights[minIdx] += estimateCardWeight(note);
    }
    return cols;
  }, [visibleNotes, effectiveCols]);

  const activeReaderNote = useMemo(
    () => (readerState ? notes.find((n) => n.id === readerState.noteId) ?? null : null),
    [notes, readerState]
  );

  if (authState === 'checking') {
    return (
      <div className="auth-screen">
        <div className="ambient-backdrop" aria-hidden="true" />
        <div style={{ position: 'relative', zIndex: 1, color: 'var(--ink-muted)', fontSize: 13.5 }}>
          正在开启书房大画廊…
        </div>
      </div>
    );
  }

  if (authState === 'unauthed') {
    return (
      <>
        <LoginView
          onSuccess={() => {
            void loadMetadata();
          }}
        />
        <ToastStack toasts={toasts} />
      </>
    );
  }

  const renderCard = (note: Note) => (
    <JournalCard
      key={note.id}
      note={note}
      settings={settings}
      mergeMode={mergeMode}
      mergeSelected={mergeIds.includes(note.id)}
      onToggleMergeSelect={handleToggleMergeSelect}
      onOpenReader={(n, edit = false) => setReaderState({ noteId: n.id, edit })}
      onTagClick={(tag) => {
        setActiveView('all');
        setActiveTag(tag);
      }}
      onImageClick={(src, all) =>
        setLightbox({ images: all, index: Math.max(0, all.indexOf(src)) })
      }
      onNoteUpdated={handleNoteUpdated}
      onNoteDeleted={handleNoteDeleted}
      onOpenShare={(n) => setShareTarget(n)}
      onNotify={notify}
    />
  );

  const showTags = settings?.showTags !== false;

  return (
    <>
      <div className="ambient-backdrop" aria-hidden="true" />

      <TopNavbar
        mobileOpen={mobileNavOpen}
        onOpenMobile={() => setMobileNavOpen(true)}
        onCloseMobile={() => setMobileNavOpen(false)}
        activeView={activeView}
        onSelectView={(v) => {
          setActiveView(v);
          setActiveKind('all');
          setMergeMode(false);
          setMergeIds([]);
        }}
        onClearFilters={() => {
          setActiveTag(null);
          setActiveKind('all');
        }}
        stats={stats}
        settings={settings}
        searchInput={searchInput}
        onChangeSearchInput={setSearchInput}
        onClearSearch={() => {
          setSearchInput('');
          setSearchQuery(null);
        }}
        onOpenCommandPalette={() => setCmdOpen(true)}
        atmosphere={atmosphere}
        onSelectAtmosphere={handleSelectAtmosphere}
        resolvedTheme={resolvedTheme}
        fontStyle={fontStyle}
        onToggleTheme={handleToggleTheme}
        onCycleFontStyle={handleCycleFontStyle}
        onOpenSettings={() => setSettingsOpen(true)}
        onLogout={() => void handleLogout()}
      />

      <main className="gallery-main" aria-label="书房大画廊">
        {activeView === 'attachments' ? (
          <div className="attachments-card-pane">
            <AttachmentsView
              onImageClick={(src, all) =>
                setLightbox({ images: all, index: Math.max(0, all.indexOf(src)) })
              }
              onNotify={notify}
            />
          </div>
        ) : (
          <>
            {(activeTag || searchQuery) && (
              <div className="stage-filter-bar">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  {activeTag && (
                    <span className="filter-tag-badge">
                      <Hash size={13} />
                      <span>{activeTag}</span>
                    </span>
                  )}
                  {searchQuery && <span>正在检索「{searchQuery}」</span>}
                </div>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ height: 26, padding: '0 8px', fontSize: 12.5 }}
                  onClick={() => {
                    setActiveTag(null);
                    setSearchInput('');
                    setSearchQuery(null);
                  }}
                >
                  清除筛选
                </button>
              </div>
            )}

            {activeView === 'all' && !activeTag && !searchQuery && (
              <div className="hero-ribbon">
                <JournalComposer
                  tags={tags}
                  settings={settings}
                  focusTrigger={composerFocusTick}
                  incomingText={incomingClip}
                  onNoteCreated={handleNoteCreated}
                  onNotify={notify}
                />

                {walkNote && (
                  <section className="walk-ribbon-card" aria-label="随机漫步">
                    <div className="walk-ribbon-head">
                      <span className="walk-badge">
                        <Compass size={12} />
                        <span>随机漫步 · 旧日重逢</span>
                      </span>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{ height: 26, padding: '0 9px', fontSize: 12 }}
                        onClick={() => pickRandomWalk(walkNote.id)}
                      >
                        <RefreshCw size={12} />
                        <span>换一篇</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      className="walk-snippet-btn"
                      onClick={() => setReaderState({ noteId: walkNote.id, edit: false })}
                      title="点击大窗重温此篇"
                    >
                      <div className="walk-snippet">
                        {extractPreviewSnippet(walkNote.content, 108) || '[图片或附件记录]'}
                      </div>
                    </button>

                    <div className="walk-ribbon-foot tabular">
                      <span>{formatCardTime(walkNote.created_at)}</span>
                      <span>
                        {stats ? `共 ${stats.memos} 条收藏 · ${tags.length} 个标签` : '个人知识收藏库'}
                      </span>
                    </div>
                  </section>
                )}
              </div>
            )}

            <div className="gallery-toolbar">
              <div className="toolbar-left">
                {searchedNotes.length > 0 && (
                  <>
                    <button
                      type="button"
                      className={`kind-chip ${activeKind === 'all' ? 'active' : ''}`}
                      onClick={() => setActiveKind('all')}
                    >
                      <span>全部</span>
                      <span className="kind-chip-num tabular">{searchedNotes.length}</span>
                    </button>
                    {KIND_ORDER.filter((k) => (kindCounts[k] || 0) > 0).map((k) => (
                      <button
                        key={k}
                        type="button"
                        className={`kind-chip ${activeKind === k ? 'active' : ''}`}
                        onClick={() => setActiveKind((cur) => (cur === k ? 'all' : k))}
                      >
                        <span className={`kind-dot ${k}`} aria-hidden="true" />
                        <span>{KIND_LABELS[k]}</span>
                        <span className="kind-chip-num tabular">{kindCounts[k]}</span>
                      </button>
                    ))}
                  </>
                )}

                {showTags &&
                  tags.slice(0, 10).map((tag) => (
                    <button
                      key={tag.name}
                      type="button"
                      className={`tag-pill-btn ${activeTag === tag.name ? 'active' : ''}`}
                      onClick={() => setActiveTag(activeTag === tag.name ? null : tag.name)}
                    >
                      <Hash size={11} />
                      <span>{tag.name}</span>
                    </button>
                  ))}
              </div>

              <div className="toolbar-right">
                <div className="view-mode-switch" role="tablist" aria-label="视图切换">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === 'gallery'}
                    className={`view-mode-btn ${viewMode === 'gallery' ? 'active' : ''}`}
                    onClick={() => handleChangeViewMode('gallery')}
                  >
                    <LayoutGrid size={13} />
                    <span>画廊</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === 'list'}
                    className={`view-mode-btn ${viewMode === 'list' ? 'active' : ''}`}
                    onClick={() => handleChangeViewMode('list')}
                  >
                    <List size={13} />
                    <span>清单</span>
                  </button>
                </div>

                <button
                  type="button"
                  className={`btn ${mergeMode ? 'btn-primary' : ''}`}
                  onClick={() => {
                    setMergeMode((v) => !v);
                    setMergeIds([]);
                  }}
                >
                  <Layers size={14} />
                  <span>{mergeMode ? '退出合并' : '合并'}</span>
                </button>

                <button
                  type="button"
                  className="btn"
                  style={{ width: 33, padding: 0 }}
                  title="刷新"
                  aria-label="刷新"
                  onClick={() => {
                    void loadNotes(1, false);
                    void refreshSidebarStats();
                  }}
                >
                  <RefreshCw size={14} />
                </button>
              </div>
            </div>

            {loadingNotes && notes.length === 0 ? (
              <div className="empty-state">
                <p>正在铺展大画廊…</p>
              </div>
            ) : visibleNotes.length === 0 ? (
              <div className="empty-state">
                <p>
                  {searchInput || activeTag || activeKind !== 'all'
                    ? '没有找到符合条件的记录'
                    : activeView === 'favorites'
                    ? '暂无珍藏卡片'
                    : activeView === 'archived'
                    ? '归档箱空空如也'
                    : '写下第一条此刻的灵感吧'}
                </p>
              </div>
            ) : viewMode === 'list' ? (
              <div className="list-surface" role="list">
                {visibleNotes.map((note) => (
                  <JournalListRow
                    key={note.id}
                    note={note}
                    mergeMode={mergeMode}
                    mergeSelected={mergeIds.includes(note.id)}
                    onToggleMergeSelect={handleToggleMergeSelect}
                    onOpenReader={(n, edit = false) => setReaderState({ noteId: n.id, edit })}
                    onNotify={notify}
                  />
                ))}
              </div>
            ) : (
              <div className={`gallery-grid cols-${effectiveCols}`}>
                {balancedColumns.map((colNotes, colIdx) => (
                  <div key={colIdx} className="journal-col">
                    {colNotes.map(renderCard)}
                  </div>
                ))}
              </div>
            )}

            {hasMore && (
              <div className="journal-load-more">
                <button
                  type="button"
                  className="btn"
                  disabled={loadingNotes}
                  onClick={() => void loadNotes(page + 1, true)}
                >
                  {loadingNotes ? '加载中…' : '翻阅更早的记录'}
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {mergeMode && (
        <div className="merge-floating-bar" role="region" aria-label="多选合并操作栏">
          <span className="tabular" style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
            已选 <strong>{mergeIds.length}</strong> / 2 篇（先选为主卡，后选并入末尾）
          </span>
          <button
            type="button"
            className="btn btn-primary"
            style={{ height: 32 }}
            disabled={mergeIds.length !== 2}
            onClick={() => void handleMergeSelected()}
          >
            <Check size={14} />
            <span>确认合并</span>
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ height: 32 }}
            onClick={() => {
              setMergeMode(false);
              setMergeIds([]);
            }}
          >
            取消
          </button>
        </div>
      )}

      <ReaderSheetModal
        note={activeReaderNote}
        initialEdit={Boolean(readerState?.edit)}
        tags={tags}
        settings={settings}
        onClose={() => setReaderState(null)}
        onTagClick={(tag) => {
          setActiveView('all');
          setActiveTag(tag);
        }}
        onImageClick={(src, all) =>
          setLightbox({ images: all, index: Math.max(0, all.indexOf(src)) })
        }
        onNoteUpdated={handleNoteUpdated}
        onNoteDeleted={handleNoteDeleted}
        onOpenShare={(n) => setShareTarget(n)}
        onNotify={notify}
      />

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        localNotes={notes}
        resolvedTheme={resolvedTheme}
        onToggleTheme={handleToggleTheme}
        onFocusComposer={() => {
          setActiveView('all');
          setActiveTag(null);
          setActiveKind('all');
          setSearchInput('');
          setSearchQuery(null);
          setComposerFocusTick((n) => n + 1);
        }}
        onApplySearchQuery={(q) => {
          setActiveView('all');
          setSearchInput(q);
          setSearchQuery(q);
        }}
        onSelectNote={(note) => {
          setActiveView(note.is_archived ? 'archived' : 'all');
          setNotes((prev) => (prev.some((n) => n.id === note.id) ? prev : [note, ...prev]));
          setReaderState({ noteId: note.id, edit: false });
        }}
      />

      <ShareModal
        note={shareTarget}
        onClose={() => setShareTarget(null)}
        onNotify={notify}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        atmosphere={atmosphere}
        fontStyle={fontStyle}
        onChangeAtmosphere={handleSelectAtmosphere}
        onChangeFontStyle={handleChangeFontStyle}
        onClose={() => setSettingsOpen(false)}
        onNotify={notify}
        onSave={async (next) => {
          await api.saveSettings(next);
          setSettings(next);
          notify('偏好设置已保存');
        }}
      />

      {lightbox && (
        <Lightbox
          images={lightbox.images}
          index={lightbox.index}
          onClose={() => setLightbox(null)}
          onChangeIndex={(next) => setLightbox((prev) => (prev ? { ...prev, index: next } : null))}
        />
      )}

      <ToastStack toasts={toasts} />
    </>
  );
};
