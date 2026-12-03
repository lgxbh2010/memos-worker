import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Menu, PanelLeft, Search } from 'lucide-react';
import type { Note, Stats, TagInfo, UserSettings } from '../types/memo';
import { api, UnauthorizedError } from '../lib/api';
import {
  applyFontStyle,
  applyTheme,
  cycleFontStyle,
  cycleThemePreference,
  getFontStyle,
  getThemePreference,
  resolveTheme,
  type FontStyle,
  type ResolvedTheme,
  type ThemePreference,
} from '../lib/theme';
import { LoginView } from '../components/LoginView';
import { Sidebar, type NavView } from '../components/Sidebar';
import { NoteListPane } from '../components/NoteListPane';
import { NoteCanvasPane } from '../components/NoteCanvasPane';
import { CommandPalette } from '../components/CommandPalette';
import { AttachmentsView } from '../components/AttachmentsView';
import { Lightbox } from '../components/Lightbox';
import { ShareModal } from '../components/ShareModal';
import { SettingsModal } from '../components/SettingsModal';
import { ToastStack, type ToastItem } from '../components/Toast';

export const MainApp: React.FC = () => {
  const [authState, setAuthState] = useState<'checking' | 'authed' | 'unauthed'>('checking');
  const [notes, setNotes] = useState<Note[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingNotes, setLoadingNotes] = useState(false);

  const [activeView, setActiveView] = useState<NavView>('all');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState<string | null>(null);

  const [selectedNoteId, setSelectedNoteId] = useState<number | null>(null);
  const [creatingNew, setCreatingNew] = useState(false);
  const [editing, setEditing] = useState(false);
  const [mobilePane, setMobilePane] = useState<'list' | 'canvas'>('list');

  const [stats, setStats] = useState<Stats | null>(null);
  const [tags, setTags] = useState<TagInfo[]>([]);
  const [settings, setSettings] = useState<UserSettings | null>(null);

  const [themePref, setThemePref] = useState<ThemePreference>(() => getThemePreference());
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveTheme(getThemePreference())
  );
  const [fontStyle, setFontStyle] = useState<FontStyle>(() => getFontStyle());

  const [desktopNavCollapsed, setDesktopNavCollapsed] = useState(false);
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

  const handleThemeChange = useCallback((pref: ThemePreference) => {
    setThemePref(pref);
    setResolvedTheme(applyTheme(pref));
  }, []);

  const handleToggleTheme = useCallback(() => {
    handleThemeChange(cycleThemePreference(themePref));
  }, [themePref, handleThemeChange]);

  const handleChangeFontStyle = useCallback((next: FontStyle) => {
    setFontStyle(applyFontStyle(next));
  }, []);

  const handleCycleFontStyle = useCallback(() => {
    handleChangeFontStyle(cycleFontStyle(fontStyle));
  }, [fontStyle, handleChangeFontStyle]);

  useEffect(() => {
    if (themePref !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setResolvedTheme(applyTheme('system'));
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [themePref]);

  // Debounce middle-pane search input
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (!trimmed) {
      setSearchQuery(null);
      return;
    }
    if (trimmed.length < 2) return;
    const t = window.setTimeout(() => {
      setSearchQuery(trimmed);
    }, 200);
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

        setNotes((prev) => {
          const next = append ? [...prev, ...res.notes] : res.notes;
          if (!append) {
            setSelectedNoteId((cur) => {
              if (cur && next.some((n) => n.id === cur)) return cur;
              return next[0]?.id ?? null;
            });
          }
          return next;
        });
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
      setSelectedNoteId(targetId);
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
      setSelectedNoteId(created.id);
      setCreatingNew(false);
      setEditing(false);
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
      setNotes((prev) => {
        const next = prev.filter((n) => n.id !== id);
        setSelectedNoteId((cur) => (cur === id ? next[0]?.id ?? null : cur));
        return next;
      });
      setEditing(false);
      void refreshSidebarStats();
    },
    [refreshSidebarStats]
  );

  // Instant 1-char local filter while >=2 chars hit backend FTS
  const visibleNotes =
    searchInput.trim().length === 1
      ? notes.filter((n) => n.content.toLowerCase().includes(searchInput.trim().toLowerCase()))
      : notes;

  const activeNote =
    visibleNotes.find((n) => n.id === selectedNoteId) ?? visibleNotes[0] ?? null;

  if (authState === 'checking') {
    return (
      <div className="auth-screen">
        <div className="mono" style={{ color: 'var(--ink-muted)', fontSize: 13 }}>
          正在打开书房…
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

  return (
    <div className="studio-shell">
      <Sidebar
        desktopCollapsed={desktopNavCollapsed}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        activeView={activeView}
        onSelectView={(v) => {
          setActiveView(v);
          setCreatingNew(false);
          setEditing(false);
          setMergeMode(false);
          setMergeIds([]);
          setMobilePane('list');
        }}
        activeTag={activeTag}
        onSelectTag={(tag) => {
          setActiveTag(tag);
          setCreatingNew(false);
          setEditing(false);
        }}
        stats={stats}
        tags={tags}
        settings={settings}
        resolvedTheme={resolvedTheme}
        fontStyle={fontStyle}
        onToggleTheme={handleToggleTheme}
        onCycleFontStyle={handleCycleFontStyle}
        onOpenSettings={() => setSettingsOpen(true)}
        onLogout={() => void handleLogout()}
      />

      {activeView === 'attachments' ? (
        <main className="studio-canvas-pane" aria-label="图片与附件库">
          <header className="canvas-topbar">
            <div className="canvas-topbar-left">
              <button
                type="button"
                className="icon-btn mobile-only"
                onClick={() => setMobileNavOpen(true)}
                aria-label="打开目录"
              >
                <Menu size={17} />
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setDesktopNavCollapsed((v) => !v)}
                title={desktopNavCollapsed ? '展开书房目录' : '收起目录'}
              >
                <PanelLeft size={16} />
              </button>
              <span className="serif" style={{ fontWeight: 600, fontSize: 15.5 }}>
                图片与附件
              </span>
            </div>
            <div className="canvas-topbar-right">
              <button
                type="button"
                className="icon-btn"
                title="全局搜索 (⌘K)"
                onClick={() => setCmdOpen(true)}
              >
                <Search size={15} />
              </button>
            </div>
          </header>

          <div className="canvas-scroll">
            <div className="attachments-full-pane">
              <AttachmentsView
                onImageClick={(src, all) =>
                  setLightbox({ images: all, index: Math.max(0, all.indexOf(src)) })
                }
                onNotify={notify}
              />
            </div>
          </div>
        </main>
      ) : (
        <>
          <NoteListPane
            notes={visibleNotes}
            loading={loadingNotes}
            hasMore={hasMore}
            selectedNoteId={activeNote?.id ?? null}
            creatingNew={creatingNew}
            searchInput={searchInput}
            onChangeSearchInput={setSearchInput}
            activeTag={activeTag}
            onClearTag={() => setActiveTag(null)}
            mergeMode={mergeMode}
            mergeIds={mergeIds}
            onToggleMergeMode={() => {
              setMergeMode((v) => !v);
              setMergeIds([]);
            }}
            onToggleMergeSelect={handleToggleMergeSelect}
            onExecuteMerge={() => void handleMergeSelected()}
            onSelectNote={(n) => {
              setSelectedNoteId(n.id);
              setCreatingNew(false);
              setEditing(false);
              setMobilePane('canvas');
            }}
            onStartNew={() => {
              setCreatingNew(true);
              setEditing(false);
              setMobilePane('canvas');
            }}
            onLoadMore={() => void loadNotes(page + 1, true)}
            onRefresh={() => {
              void loadNotes(1, false);
              void refreshSidebarStats();
            }}
            onOpenMobileNav={() => setMobileNavOpen(true)}
            mobileHidden={mobilePane === 'canvas'}
          />

          <NoteCanvasPane
            note={activeNote}
            creatingNew={creatingNew}
            editing={editing}
            onSetEditing={setEditing}
            onCancelCreate={() => {
              setCreatingNew(false);
              if (!activeNote) setMobilePane('list');
            }}
            onStartNew={() => {
              setCreatingNew(true);
              setEditing(false);
              setMobilePane('canvas');
            }}
            desktopCollapsed={desktopNavCollapsed}
            onToggleDesktopNav={() => setDesktopNavCollapsed((v) => !v)}
            onMobileBack={() => {
              setCreatingNew(false);
              setEditing(false);
              setMobilePane('list');
            }}
            mobileHidden={mobilePane === 'list'}
            tags={tags}
            settings={settings}
            mergeMode={mergeMode}
            onToggleMergeMode={() => {
              setMergeMode((v) => !v);
              setMergeIds([]);
            }}
            onOpenCommandPalette={() => setCmdOpen(true)}
            onTagClick={(tag) => {
              setActiveView('all');
              setActiveTag(tag);
              setCreatingNew(false);
              setEditing(false);
            }}
            onImageClick={(src, all) =>
              setLightbox({ images: all, index: Math.max(0, all.indexOf(src)) })
            }
            onNoteCreated={handleNoteCreated}
            onNoteUpdated={handleNoteUpdated}
            onNoteDeleted={handleNoteDeleted}
            onOpenShare={(n) => setShareTarget(n)}
            onNotify={notify}
          />
        </>
      )}

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        localNotes={notes}
        resolvedTheme={resolvedTheme}
        onToggleTheme={handleToggleTheme}
        onFocusComposer={() => {
          setActiveView('all');
          setCreatingNew(true);
          setEditing(false);
          setMobilePane('canvas');
        }}
        onApplySearchQuery={(q) => {
          setActiveView('all');
          setSearchInput(q);
          setSearchQuery(q);
          setMobilePane('list');
        }}
        onSelectNote={(note) => {
          setActiveView(note.is_archived ? 'archived' : 'all');
          setNotes((prev) => (prev.some((n) => n.id === note.id) ? prev : [note, ...prev]));
          setSelectedNoteId(note.id);
          setCreatingNew(false);
          setEditing(false);
          setMobilePane('canvas');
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
        fontStyle={fontStyle}
        onChangeThemePref={handleThemeChange}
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
