import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Columns2,
  Hash,
  Layers,
  LayoutGrid,
  List as ListIcon,
  Menu,
  Merge,
  Moon,
  RefreshCw,
  Search,
  Sun,
  X,
} from 'lucide-react';
import type { Note, Stats, TagInfo, TimelineData, UserSettings } from '../types/memo';
import { api, UnauthorizedError } from '../lib/api';
import { getDayRangeTimestamps, getLocalTimeZone } from '../lib/time';
import {
  applyFontStyle,
  applyPalette,
  applyTheme,
  cycleFontStyle,
  cycleThemePreference,
  getFontStyle,
  getPalette,
  getThemePreference,
  resolveTheme,
  type FontStyle,
  type PaletteId,
  type ResolvedTheme,
  type ThemePreference,
} from '../lib/theme';
import { LoginView } from '../components/LoginView';
import { Sidebar, type NavView } from '../components/Sidebar';
import { Composer } from '../components/Composer';
import { OverviewCard } from '../components/OverviewCard';
import { MemoCard } from '../components/MemoCard';
import { SplitView } from '../components/SplitView';
import { NoteReaderModal } from '../components/NoteReaderModal';
import { CommandPalette } from '../components/CommandPalette';
import { AttachmentsView } from '../components/AttachmentsView';
import { Lightbox } from '../components/Lightbox';
import { ShareModal } from '../components/ShareModal';
import { SettingsModal } from '../components/SettingsModal';
import { ToastStack, type ToastItem } from '../components/Toast';

type LayoutMode = 'masonry' | 'split' | 'stream';
const LAYOUT_KEY = 'memos-layout';

function getInitialLayout(): LayoutMode {
  const raw = localStorage.getItem(LAYOUT_KEY);
  if (raw === 'masonry' || raw === 'split' || raw === 'stream') return raw;
  return 'masonry';
}

function getColumnCount(width: number): number {
  if (width >= 1360) return 3;
  if (width >= 960) return 2;
  return 1;
}

function distributeBalancedColumns(items: Note[], colCount: number): Note[][] {
  const cols: Note[][] = Array.from({ length: colCount }, () => []);
  const heights: number[] = Array.from({ length: colCount }, () => 0);
  if (colCount <= 1) {
    cols[0] = items;
    return cols;
  }

  items.forEach((item, idx) => {
    // Keep top row strictly left-to-right chronological
    let targetCol = idx;
    if (idx >= colCount) {
      targetCol = 0;
      for (let c = 1; c < colCount; c++) {
        if (heights[c] < heights[targetCol]) {
          targetCol = c;
        }
      }
    }
    cols[targetCol].push(item);
    const estContent = Math.min(item.content.length, 460);
    const estLines = item.content.split('\n').length * 22;
    const estFiles = (item.files?.length || 0) * 44;
    heights[targetCol] += 130 + Math.min(estLines, 260) + estContent * 0.35 + estFiles;
  });

  return cols;
}

export const MainApp: React.FC = () => {
  const [authState, setAuthState] = useState<'checking' | 'authed' | 'unauthed'>('checking');
  const [notes, setNotes] = useState<Note[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingNotes, setLoadingNotes] = useState(false);

  const [activeView, setActiveView] = useState<NavView>('all');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<{ year: number; month: number; day: number } | null>(null);
  const [searchQuery, setSearchQuery] = useState<string | null>(null);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(() => getInitialLayout());
  const [colCount, setColCount] = useState<number>(() =>
    typeof window !== 'undefined' ? getColumnCount(window.innerWidth) : 3
  );

  const [stats, setStats] = useState<Stats | null>(null);
  const [tags, setTags] = useState<TagInfo[]>([]);
  const [timeline, setTimeline] = useState<TimelineData>({});
  const [settings, setSettings] = useState<UserSettings | null>(null);

  const [themePref, setThemePref] = useState<ThemePreference>(() => getThemePreference());
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveTheme(getThemePreference())
  );
  const [palette, setPalette] = useState<PaletteId>(() => getPalette());
  const [fontStyle, setFontStyle] = useState<FontStyle>(() => getFontStyle());

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState<Note | null>(null);
  const [readerTarget, setReaderTarget] = useState<Note | null>(null);
  const [lightbox, setLightbox] = useState<{ images: string[]; index: number } | null>(null);
  const [mergeMode, setMergeMode] = useState(false);
  const [mergeIds, setMergeIds] = useState<number[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const toastSeq = useRef(1);

  const notify = useCallback((message: string, kind: 'info' | 'error' = 'info') => {
    const id = toastSeq.current++;
    setToasts((prev) => [...prev, { id, message, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
  }, []);

  const handleThemeChange = useCallback((pref: ThemePreference) => {
    setThemePref(pref);
    setResolvedTheme(applyTheme(pref));
  }, []);

  const handleToggleTheme = useCallback(() => {
    const next = cycleThemePreference(themePref);
    handleThemeChange(next);
  }, [themePref, handleThemeChange]);

  const handleChangePalette = useCallback((next: PaletteId) => {
    setPalette(applyPalette(next));
  }, []);

  const handleChangeFontStyle = useCallback((next: FontStyle) => {
    setFontStyle(applyFontStyle(next));
  }, []);

  const handleCycleFontStyle = useCallback(() => {
    const next = cycleFontStyle(fontStyle);
    handleChangeFontStyle(next);
  }, [fontStyle, handleChangeFontStyle]);

  const handleChangeLayout = useCallback((mode: LayoutMode) => {
    setLayoutMode(mode);
    localStorage.setItem(LAYOUT_KEY, mode);
  }, []);

  useEffect(() => {
    const updateCols = () => {
      setColCount(getColumnCount(window.innerWidth));
    };
    const mqWide = window.matchMedia('(min-width: 1360px)');
    const mqMid = window.matchMedia('(min-width: 960px)');
    window.addEventListener('resize', updateCols);
    mqWide.addEventListener('change', updateCols);
    mqMid.addEventListener('change', updateCols);
    updateCols();
    return () => {
      window.removeEventListener('resize', updateCols);
      mqWide.removeEventListener('change', updateCols);
      mqMid.removeEventListener('change', updateCols);
    };
  }, []);

  useEffect(() => {
    if (themePref !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setResolvedTheme(applyTheme('system'));
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [themePref]);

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
      const [s, t, tl, cfg] = await Promise.all([
        api.getStats(),
        api.getTags(),
        api.getTimeline(getLocalTimeZone()),
        api.getSettings(),
      ]);
      setStats(s);
      setTags(t);
      setTimeline(tl);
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
        const range = selectedDate
          ? getDayRangeTimestamps(selectedDate.year, selectedDate.month, selectedDate.day)
          : { startTimestamp: null, endTimestamp: null };

        const res = searchQuery
          ? await api.searchNotes({
              q: searchQuery,
              page: targetPage,
              tag: activeTag,
              startTimestamp: range.startTimestamp,
              endTimestamp: range.endTimestamp,
              favorites: activeView === 'favorites',
            })
          : await api.getNotes({
              page: targetPage,
              tag: activeTag,
              startTimestamp: range.startTimestamp,
              endTimestamp: range.endTimestamp,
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
        notify(err instanceof Error ? err.message : '加载笔记失败', 'error');
      } finally {
        setLoadingNotes(false);
      }
    },
    [activeView, activeTag, selectedDate, searchQuery, notify]
  );

  useEffect(() => {
    void loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    if (authState === 'authed' && activeView !== 'attachments') {
      void loadNotes(1, false);
    }
  }, [authState, activeView, activeTag, selectedDate, searchQuery, loadNotes]);

  const refreshSidebarStats = async () => {
    try {
      const [s, t, tl] = await Promise.all([
        api.getStats(),
        api.getTags(),
        api.getTimeline(getLocalTimeZone()),
      ]);
      setStats(s);
      setTags(t);
      setTimeline(tl);
    } catch {
      // ignore
    }
  };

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

  const scrollToNoteElement = (id: number) => {
    window.setTimeout(() => {
      const el = document.getElementById(`memo-${id}`);
      if (el) {
        const y = el.getBoundingClientRect().top + window.scrollY - 72;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      }
    }, 60);
  };

  const handleNoteUpdated = useCallback((updated: Note) => {
    setNotes((prev) => {
      const replaced = prev.map((n) => (n.id === updated.id ? updated : n));
      return [...replaced].sort((a, b) => {
        const pinDiff = Number(Boolean(b.is_pinned)) - Number(Boolean(a.is_pinned));
        if (pinDiff !== 0) return pinDiff;
        return b.updated_at - a.updated_at;
      });
    });
    setReaderTarget((prev) => (prev && prev.id === updated.id ? updated : prev));
    void refreshSidebarStats();
  }, []);

  const handleNoteDeleted = useCallback((id: number) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
    setReaderTarget((prev) => (prev && prev.id === id ? null : prev));
    void refreshSidebarStats();
  }, []);

  const todayHeaderStr = useMemo(() => {
    const d = new Date();
    const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日 · ${weekdays[d.getDay()]}`;
  }, []);

  const pinnedNotes = useMemo(() => notes.filter((n) => Boolean(n.is_pinned)), [notes]);
  const regularNotes = useMemo(() => notes.filter((n) => !Boolean(n.is_pinned)), [notes]);

  const pinnedCols = useMemo(
    () => distributeBalancedColumns(pinnedNotes, colCount),
    [pinnedNotes, colCount]
  );
  const regularCols = useMemo(
    () => distributeBalancedColumns(regularNotes, colCount),
    [regularNotes, colCount]
  );

  const groupedTimelineItems = useMemo(() => {
    type Entry =
      | { kind: 'divider'; key: string; label: string }
      | { kind: 'note'; note: Note; lastInGroup: boolean };

    const raw: Entry[] = [];
    let lastGroup = '';
    let hasPinnedDivider = false;

    notes.forEach((note, idx) => {
      const nextNote = notes[idx + 1];
      if (note.is_pinned) {
        if (!hasPinnedDivider) {
          raw.push({ kind: 'divider', key: 'div-pinned', label: '置顶笔记' });
          hasPinnedDivider = true;
        }
        const lastInGroup = !nextNote || !nextNote.is_pinned;
        raw.push({ kind: 'note', note, lastInGroup });
        return;
      }

      const d = new Date(note.updated_at);
      const groupLabel = `${d.getFullYear()} 年 ${d.getMonth() + 1} 月`;
      if (groupLabel !== lastGroup) {
        raw.push({ kind: 'divider', key: `div-${groupLabel}`, label: groupLabel });
        lastGroup = groupLabel;
      }

      let lastInGroup = true;
      if (nextNote && !nextNote.is_pinned) {
        const nd = new Date(nextNote.updated_at);
        const nextLabel = `${nd.getFullYear()} 年 ${nd.getMonth() + 1} 月`;
        lastInGroup = nextLabel !== groupLabel;
      }
      raw.push({ kind: 'note', note, lastInGroup });
    });

    return raw;
  }, [notes]);

  if (authState === 'checking') {
    return (
      <div className="auth-screen">
        <div className="mono" style={{ color: 'var(--text-muted)', fontSize: 13 }}>
          正在连接 Memos...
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

  const viewTitle =
    activeView === 'favorites'
      ? '收藏'
      : activeView === 'archived'
      ? '归档'
      : activeView === 'attachments'
      ? '图片与附件'
      : '随记';

  const showComposerHero = activeView === 'all' && !searchQuery && !activeTag && !selectedDate;
  const showOverview = settings?.showHeatmap !== false;
  const isStreamNarrow = activeView !== 'attachments' && layoutMode === 'stream';

  const renderCard = (note: Note, defaultTruncate: boolean) => (
    <MemoCard
      key={note.id}
      note={note}
      tags={tags}
      settings={settings}
      defaultTruncate={defaultTruncate}
      mergeMode={mergeMode}
      mergeSelected={mergeIds.includes(note.id)}
      onToggleMergeSelect={handleToggleMergeSelect}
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
      onOpenReader={(n) => setReaderTarget(n)}
      onNotify={notify}
    />
  );

  return (
    <div className="app-shell">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeView={activeView}
        onSelectView={(v) => {
          setActiveView(v);
          setMergeMode(false);
          setMergeIds([]);
        }}
        activeTag={activeTag}
        onSelectTag={setActiveTag}
        hasSelectedDate={Boolean(selectedDate)}
        onClearDate={() => setSelectedDate(null)}
        stats={stats}
        tags={tags}
        settings={settings}
        resolvedTheme={resolvedTheme}
        palette={palette}
        fontStyle={fontStyle}
        onToggleTheme={handleToggleTheme}
        onChangePalette={handleChangePalette}
        onCycleFontStyle={handleCycleFontStyle}
        onOpenSearch={() => setCmdOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onLogout={() => void handleLogout()}
      />

      <div className="main-wrap">
        <header className="mobile-topbar">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setSidebarOpen(true)}
            aria-label="打开菜单"
          >
            <Menu size={18} />
          </button>
          <span className="serif" style={{ fontWeight: 600, fontSize: 16 }}>
            {viewTitle}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setCmdOpen(true)}
              aria-label="搜索"
            >
              <Search size={17} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={handleToggleTheme}
              aria-label="切换主题"
            >
              {resolvedTheme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </header>

        <main className={`main-content ${isStreamNarrow ? 'stream-narrow' : ''}`}>
          <div className="page-header">
            <div className="page-title-block">
              <h1 className="page-title">{viewTitle}</h1>
              <p className="page-subtitle">
                {todayHeaderStr}
                {stats ? ` · 共 ${stats.memos} 条` : ''}
              </p>
            </div>

            {activeView !== 'attachments' && (
              <div className="page-actions">
                <div className="segmented" role="group" aria-label="排版模式">
                  <button
                    type="button"
                    className={layoutMode === 'masonry' ? 'active' : ''}
                    title="多栏瀑布流（宽屏推荐）"
                    onClick={() => handleChangeLayout('masonry')}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  >
                    <LayoutGrid size={13} />
                    <span>多栏</span>
                  </button>
                  <button
                    type="button"
                    className={layoutMode === 'split' ? 'active' : ''}
                    title="左右分栏阅读"
                    onClick={() => handleChangeLayout('split')}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  >
                    <Columns2 size={13} />
                    <span>分栏</span>
                  </button>
                  <button
                    type="button"
                    className={layoutMode === 'stream' ? 'active' : ''}
                    title="单列时间流"
                    onClick={() => handleChangeLayout('stream')}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  >
                    <ListIcon size={13} />
                    <span>单列</span>
                  </button>
                </div>

                {mergeMode && (
                  <button
                    type="button"
                    className="btn btn-primary btn-pill"
                    disabled={mergeIds.length !== 2}
                    onClick={() => void handleMergeSelected()}
                  >
                    <Merge size={13.5} />
                    <span>
                      {mergeIds.length === 2
                        ? `并入 #${mergeIds[0]}`
                        : `已选 ${mergeIds.length}/2`}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  className={`btn ${mergeMode ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => {
                    setMergeMode((v) => !v);
                    setMergeIds([]);
                  }}
                >
                  <Layers size={13.5} />
                  <span>{mergeMode ? '退出合并' : '合并'}</span>
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title="刷新"
                  onClick={() => {
                    void loadNotes(1, false);
                    void refreshSidebarStats();
                  }}
                >
                  <RefreshCw size={14.5} />
                </button>
              </div>
            )}
          </div>

          {showComposerHero && (
            <div className={`hero-bento ${!showOverview ? 'single-col' : ''}`}>
              <Composer
                mode="create"
                tags={tags}
                settings={settings}
                inputRef={composerRef}
                onNotify={notify}
                onSubmit={async ({ content, newFiles }) => {
                  const created = await api.createNote(content, newFiles);
                  setNotes((prev) => {
                    const pinned = prev.filter((n) => Boolean(n.is_pinned));
                    const normal = prev.filter((n) => !Boolean(n.is_pinned));
                    return [...pinned, created, ...normal];
                  });
                  notify('已发布笔记');
                  void refreshSidebarStats();
                }}
              />

              {showOverview && (
                <OverviewCard
                  stats={stats}
                  tagsCount={tags.length}
                  timeline={timeline}
                  selectedDate={selectedDate}
                  onSelectDate={(d) => {
                    setSelectedDate(d);
                    if (d) setActiveView('all');
                  }}
                />
              )}
            </div>
          )}

          {(activeTag || selectedDate || searchQuery) && (
            <div className="filter-bar">
              {activeTag && (
                <span className="filter-chip">
                  <Hash size={12} /> {activeTag}
                  <button type="button" onClick={() => setActiveTag(null)} aria-label="清除标签筛选">
                    <X size={12} />
                  </button>
                </span>
              )}
              {selectedDate && (
                <span className="filter-chip">
                  <Calendar size={12} />
                  {selectedDate.year}-{String(selectedDate.month).padStart(2, '0')}-
                  {String(selectedDate.day).padStart(2, '0')}
                  <button type="button" onClick={() => setSelectedDate(null)} aria-label="清除日期筛选">
                    <X size={12} />
                  </button>
                </span>
              )}
              {searchQuery && (
                <span className="filter-chip">
                  <Search size={12} /> {searchQuery}
                  <button type="button" onClick={() => setSearchQuery(null)} aria-label="清除搜索">
                    <X size={12} />
                  </button>
                </span>
              )}
            </div>
          )}

          {activeView === 'attachments' ? (
            <AttachmentsView
              onImageClick={(src, all) =>
                setLightbox({ images: all, index: Math.max(0, all.indexOf(src)) })
              }
              onNotify={notify}
            />
          ) : loadingNotes && notes.length === 0 ? (
            <div className="empty-state">
              <p>正在加载笔记…</p>
            </div>
          ) : notes.length === 0 ? (
            <div className="empty-state">
              <p>
                {searchQuery || activeTag || selectedDate
                  ? '当前筛选条件下没有笔记'
                  : '这里还没有内容，在上方写下第一条吧'}
              </p>
            </div>
          ) : layoutMode === 'split' ? (
            <SplitView
              notes={notes}
              tags={tags}
              settings={settings}
              mergeMode={mergeMode}
              mergeIds={mergeIds}
              onToggleMergeSelect={handleToggleMergeSelect}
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
          ) : layoutMode === 'masonry' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {pinnedNotes.length > 0 && (
                <div>
                  <div className="masonry-section-label">
                    <span>置顶笔记</span>
                  </div>
                  <div className={`masonry-grid cols-${colCount}`}>
                    {pinnedCols.map((col, ci) => (
                      <div className="masonry-col" key={`pcol-${ci}`}>
                        {col.map((note) => renderCard(note, true))}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {regularNotes.length > 0 && (
                <div>
                  {pinnedNotes.length > 0 && (
                    <div className="masonry-section-label">
                      <span>全部随记</span>
                    </div>
                  )}
                  <div className={`masonry-grid cols-${colCount}`}>
                    {regularCols.map((col, ci) => (
                      <div className="masonry-col" key={`rcol-${ci}`}>
                        {col.map((note) => renderCard(note, true))}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="memo-list">
              {groupedTimelineItems.map((entry) =>
                entry.kind === 'divider' ? (
                  <div key={entry.key} className="month-divider">
                    <span>{entry.label}</span>
                  </div>
                ) : (
                  <div
                    key={entry.note.id}
                    className={`timeline-item ${entry.lastInGroup ? 'last-in-group' : ''}`}
                  >
                    <span className="timeline-dot" aria-hidden="true" />
                    {renderCard(entry.note, false)}
                  </div>
                )
              )}
            </div>
          )}

          {activeView !== 'attachments' && hasMore && (
            <button
              type="button"
              className="btn btn-pill"
              style={{ alignSelf: 'center' }}
              disabled={loadingNotes}
              onClick={() => void loadNotes(page + 1, true)}
            >
              {loadingNotes ? '加载中…' : '加载更多笔记'}
            </button>
          )}
        </main>
      </div>

      <NoteReaderModal
        note={readerTarget}
        tags={tags}
        settings={settings}
        onClose={() => setReaderTarget(null)}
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
          setSelectedDate(null);
          setSearchQuery(null);
          window.scrollTo({ top: 0, behavior: 'smooth' });
          window.setTimeout(() => composerRef.current?.focus(), 120);
        }}
        onApplySearchQuery={(q) => {
          setActiveView('all');
          setSearchQuery(q);
        }}
        onSelectNote={(note) => {
          setActiveView(note.is_archived ? 'archived' : 'all');
          setNotes((prev) => (prev.some((n) => n.id === note.id) ? prev : [note, ...prev]));
          if (layoutMode === 'masonry') {
            setReaderTarget(note);
          } else {
            scrollToNoteElement(note.id);
          }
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
        themePref={themePref}
        palette={palette}
        fontStyle={fontStyle}
        onChangeThemePref={handleThemeChange}
        onChangePalette={handleChangePalette}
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
  );
};
