import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Hash,
  Layers,
  Menu,
  RefreshCw,
  Search,
  X,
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
import { classifyNote, KIND_LABELS, type NoteCardKind } from '../lib/noteClassifier';
import { LoginView } from '../components/LoginView';
import { Sidebar, type NavView } from '../components/Sidebar';
import { JournalComposer } from '../components/JournalComposer';
import { JournalCard } from '../components/JournalCard';
import { ReaderSheetModal } from '../components/ReaderSheetModal';
import { CommandPalette } from '../components/CommandPalette';
import { AttachmentsView } from '../components/AttachmentsView';
import { Lightbox } from '../components/Lightbox';
import { ShareModal } from '../components/ShareModal';
import { SettingsModal } from '../components/SettingsModal';
import { ToastStack, type ToastItem } from '../components/Toast';

const KIND_ORDER: NoteCardKind[] = ['bookmark', 'vault', 'file', 'article', 'quote', 'note'];

function estimateCardWeight(note: Note): number {
  const c = classifyNote(note);
  if (c.kind === 'vault') return 145 + c.fields.length * 42;
  if (c.kind === 'bookmark') return 165 + (c.description ? 34 : 0) + c.fields.length * 38;
  if (c.kind === 'file') return 140 + c.files.length * 64;
  if (c.kind === 'article') return 260;
  if (c.kind === 'quote') return 145;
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

  const [readerState, setReaderState] = useState<{ noteId: number; edit: boolean } | null>(null);
  const [composerFocusTick, setComposerFocusTick] = useState(0);
  const [walkNoteId, setWalkNoteId] = useState<number | null>(null);

  const [stats, setStats] = useState<Stats | null>(null);
  const [tags, setTags] = useState<TagInfo[]>([]);
  const [settings, setSettings] = useState<UserSettings | null>(null);

  const [atmosphere, setAtmosphere] = useState<AtmosphereId>(() => getAtmosphere());
  const resolvedTheme: ResolvedTheme = atmosphere === 'aurora' ? 'dark' : 'light';
  const [fontStyle, setFontStyle] = useState<FontStyle>(() => getFontStyle());

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState<Note | null>(null);
  const [lightbox, setLightbox] = useState<{ images: string[]; index: number } | null>(null);
  const [mergeMode, setMergeMode] = useState(false);
  const [mergeIds, setMergeIds] = useState<number[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [wideGrid, setWideGrid] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1120 : true
  );

  const toastSeq = useRef(1);

  const notify = useCallback((message: string, kind: 'info' | 'error' = 'info') => {
    const id = toastSeq.current++;
    setToasts((prev) => [...prev, { id, message, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
  }, []);

  useEffect(() => {
    const onResize = () => setWideGrid(window.innerWidth >= 1120);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handleSelectAtmosphere = useCallback((id: AtmosphereId) => {
    const res = applyAtmosphere(id);
    setAtmosphere(res.atmosphere);
  }, []);

  const handleToggleTheme = useCallback(() => {
    const next: AtmosphereId = atmosphere === 'aurora' ? getLastLightAtmosphere() : 'aurora';
    handleSelectAtmosphere(next);
  }, [atmosphere, handleSelectAtmosphere]);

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

  // Count heterogeneous card kinds across current notes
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

  const [leftCol, rightCol] = useMemo(() => {
    const left: Note[] = [];
    const right: Note[] = [];
    let leftWeight = 0;
    let rightWeight = 0;

    for (const note of visibleNotes) {
      const w = estimateCardWeight(note);
      if (leftWeight <= rightWeight) {
        left.push(note);
        leftWeight += w;
      } else {
        right.push(note);
        rightWeight += w;
      }
    }
    return [left, right];
  }, [visibleNotes]);

  const activeReaderNote = useMemo(
    () => (readerState ? notes.find((n) => n.id === readerState.noteId) ?? null : null),
    [notes, readerState]
  );

  const viewTitleMap: Record<NavView, string> = {
    all: '灵感画廊',
    favorites: '珍藏',
    archived: '归档箱',
    attachments: '图片与附件库',
  };

  if (authState === 'checking') {
    return (
      <div className="auth-screen">
        <div className="ambient-backdrop" aria-hidden="true" />
        <div style={{ position: 'relative', zIndex: 1, color: 'var(--ink-muted)', fontSize: 13.5 }}>
          正在开启私人画廊…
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

  return (
    <>
      <div className="ambient-backdrop" aria-hidden="true" />
      <div className="journal-shell">
        <Sidebar
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
          activeView={activeView}
          onSelectView={(v) => {
            setActiveView(v);
            setActiveKind('all');
            setMergeMode(false);
            setMergeIds([]);
          }}
          activeTag={activeTag}
          onSelectTag={(tag) => setActiveTag(tag)}
          stats={stats}
          tags={tags}
          settings={settings}
          walkNote={walkNote}
          onRefreshWalk={() => pickRandomWalk(walkNote?.id)}
          onOpenWalkNote={(n) => setReaderState({ noteId: n.id, edit: false })}
          atmosphere={atmosphere}
          onSelectAtmosphere={handleSelectAtmosphere}
          resolvedTheme={resolvedTheme}
          fontStyle={fontStyle}
          onToggleTheme={handleToggleTheme}
          onCycleFontStyle={handleCycleFontStyle}
          onOpenSettings={() => setSettingsOpen(true)}
          onLogout={() => void handleLogout()}
        />

        <main className="journal-stage" aria-label="灵感画廊舞台">
          <header className="stage-topbar">
            <div className="stage-title-group">
              <button
                type="button"
                className="icon-btn mobile-only"
                onClick={() => setMobileNavOpen(true)}
                aria-label="打开侧栏"
              >
                <Menu size={18} />
              </button>
              <h1 className="stage-title">{viewTitleMap[activeView]}</h1>
              {activeView !== 'attachments' && (
                <span className="stage-count-text tabular">{visibleNotes.length} 篇</span>
              )}
            </div>

            <div className="stage-controls">
              {activeView !== 'attachments' && (
                <>
                  <div className="stage-search">
                    <Search size={14.5} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
                    <input
                      type="text"
                      className="stage-search-input"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="检索灵感、网址或文件名…"
                    />
                    {searchInput ? (
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ width: 22, height: 22 }}
                        onClick={() => {
                          setSearchInput('');
                          setSearchQuery(null);
                        }}
                        aria-label="清除搜索"
                      >
                        <X size={13} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="kbd"
                        onClick={() => setCmdOpen(true)}
                        title="打开全局命令面板 (⌘K)"
                      >
                        ⌘K
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    className={`btn ${mergeMode ? 'btn-primary' : ''}`}
                    style={{ height: 36 }}
                    onClick={() => {
                      setMergeMode((v) => !v);
                      setMergeIds([]);
                    }}
                  >
                    <Layers size={14.5} />
                    <span>{mergeMode ? '退出合并' : '合并'}</span>
                  </button>

                  <button
                    type="button"
                    className="icon-btn"
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 999,
                      background: 'var(--glass-bg)',
                      border: '1px solid var(--glass-border)',
                    }}
                    title="刷新列表"
                    aria-label="刷新列表"
                    onClick={() => {
                      void loadNotes(1, false);
                      void refreshSidebarStats();
                    }}
                  >
                    <RefreshCw size={14.5} />
                  </button>
                </>
              )}

              {activeView === 'attachments' && (
                <button
                  type="button"
                  className="btn"
                  style={{ height: 36 }}
                  onClick={() => setCmdOpen(true)}
                >
                  <Search size={14} />
                  <span>全局搜索</span>
                  <kbd className="kbd">⌘K</kbd>
                </button>
              )}
            </div>
          </header>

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
                <JournalComposer
                  tags={tags}
                  settings={settings}
                  focusTrigger={composerFocusTick}
                  onNoteCreated={handleNoteCreated}
                  onNotify={notify}
                />
              )}

              {searchedNotes.length > 0 && (
                <div className="kind-filter-strip" role="tablist" aria-label="按卡片形态筛选">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeKind === 'all'}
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
                      role="tab"
                      aria-selected={activeKind === k}
                      className={`kind-chip ${activeKind === k ? 'active' : ''}`}
                      onClick={() => setActiveKind((cur) => (cur === k ? 'all' : k))}
                    >
                      <span>{KIND_LABELS[k]}</span>
                      <span className="kind-chip-num tabular">{kindCounts[k]}</span>
                    </button>
                  ))}
                </div>
              )}

              {loadingNotes && notes.length === 0 ? (
                <div className="empty-state">
                  <p>正在铺展灵感画廊…</p>
                </div>
              ) : visibleNotes.length === 0 ? (
                <div className="empty-state">
                  <p>
                    {searchInput || activeTag || activeKind !== 'all'
                      ? '没有找到符合条件的记录'
                      : activeView === 'favorites'
                      ? '暂无珍藏卡片，点右上角「···」即可收入'
                      : activeView === 'archived'
                      ? '归档箱空空如也'
                      : '写下第一条此刻的灵感吧'}
                  </p>
                </div>
              ) : wideGrid ? (
                <div className="journal-grid">
                  <div className="journal-col">{leftCol.map(renderCard)}</div>
                  <div className="journal-col">{rightCol.map(renderCard)}</div>
                </div>
              ) : (
                <div className="journal-grid">
                  <div className="journal-col">{visibleNotes.map(renderCard)}</div>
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
      </div>
    </>
  );
};
