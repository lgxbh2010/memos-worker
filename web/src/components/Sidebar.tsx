import React from 'react';
import {
  Archive,
  BookOpen,
  Compass,
  FileStack,
  Hash,
  Inbox,
  LogOut,
  Moon,
  RefreshCw,
  Search,
  Settings,
  Star,
  Sun,
  Type,
  X,
} from 'lucide-react';
import type { Note, Stats, TagInfo, UserSettings } from '../types/memo';
import {
  ATMOSPHERE_OPTIONS,
  FONT_OPTIONS,
  type AtmosphereId,
  type FontStyle,
  type ResolvedTheme,
} from '../lib/theme';
import { KIND_LABELS, type NoteCardKind } from '../lib/noteClassifier';
import { extractPreviewSnippet } from '../lib/markdown';
import { formatCardTime } from '../lib/time';

export type NavView = 'all' | 'favorites' | 'archived' | 'attachments';

const MINI_STAT_KINDS: NoteCardKind[] = ['bookmark', 'vault', 'file', 'article'];

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  activeTag: string | null;
  onSelectTag: (tag: string | null) => void;
  activeKind: NoteCardKind | 'all';
  onSelectKind: (kind: NoteCardKind | 'all') => void;
  kindCounts: Partial<Record<NoteCardKind, number>>;
  stats: Stats | null;
  tags: TagInfo[];
  settings: UserSettings | null;
  walkNote: Note | null;
  onRefreshWalk: () => void;
  onOpenWalkNote: (note: Note) => void;
  onOpenCommandPalette: () => void;
  atmosphere: AtmosphereId;
  onSelectAtmosphere: (id: AtmosphereId) => void;
  resolvedTheme: ResolvedTheme;
  fontStyle: FontStyle;
  onToggleTheme: () => void;
  onCycleFontStyle: () => void;
  onOpenSettings: () => void;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  mobileOpen,
  onCloseMobile,
  activeView,
  onSelectView,
  activeTag,
  onSelectTag,
  activeKind,
  onSelectKind,
  kindCounts,
  stats,
  tags,
  settings,
  walkNote,
  onRefreshWalk,
  onOpenWalkNote,
  onOpenCommandPalette,
  atmosphere,
  onSelectAtmosphere,
  resolvedTheme,
  fontStyle,
  onToggleTheme,
  onCycleFontStyle,
  onOpenSettings,
  onLogout,
}) => {
  const showFavorites = settings?.showFavorites !== false;
  const showArchive = settings?.showArchive !== false;
  const showDocs = settings?.showDocs !== false;
  const showTags = settings?.showTags !== false;

  const activeFontMeta = FONT_OPTIONS.find((f) => f.id === fontStyle) || FONT_OPTIONS[0];
  const activeAtmoMeta = ATMOSPHERE_OPTIONS.find((a) => a.id === atmosphere) || ATMOSPHERE_OPTIONS[0];

  const handleNav = (view: NavView) => {
    onSelectView(view);
    onCloseMobile();
  };

  return (
    <>
      <div className={`drawer-scrim ${mobileOpen ? 'open' : ''}`} onClick={onCloseMobile} />
      <aside className={`bento-rail ${mobileOpen ? 'mobile-open' : ''}`} aria-label="工作台命令栏">
        <div className="rail-masthead">
          <div className="rail-brand-top">
            <a href="/" className="brand">
              <span className="brand-mark" aria-hidden="true">M</span>
              <span>Memos</span>
            </a>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className="rail-status-pill tabular" title="工作台已就绪">
                <span className="rail-status-led" aria-hidden="true" />
                <span>{stats ? `${stats.memos} 条` : '在线'}</span>
              </span>
              {mobileOpen && (
                <button
                  type="button"
                  className="icon-btn"
                  onClick={onCloseMobile}
                  aria-label="收起侧栏"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            className="rail-cmd-btn"
            onClick={() => {
              onOpenCommandPalette();
              onCloseMobile();
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <Search size={13} />
              <span>快速命令与全库检索</span>
            </span>
            <kbd className="kbd">⌘K</kbd>
          </button>
        </div>

        <nav className="rail-nav" aria-label="视图">
          <button
            type="button"
            className={`rail-nav-item ${activeView === 'all' && !activeTag ? 'active' : ''}`}
            onClick={() => {
              onSelectTag(null);
              handleNav('all');
            }}
          >
            <span className="rail-nav-left">
              <Inbox size={14.5} strokeWidth={1.7} />
              <span>全部工作台</span>
            </span>
            {stats && <span className="rail-nav-count">{stats.memos}</span>}
          </button>

          {showFavorites && (
            <button
              type="button"
              className={`rail-nav-item ${activeView === 'favorites' ? 'active' : ''}`}
              onClick={() => handleNav('favorites')}
            >
              <span className="rail-nav-left">
                <Star size={14.5} strokeWidth={1.7} />
                <span>珍藏</span>
              </span>
            </button>
          )}

          {showArchive && (
            <button
              type="button"
              className={`rail-nav-item ${activeView === 'archived' ? 'active' : ''}`}
              onClick={() => handleNav('archived')}
            >
              <span className="rail-nav-left">
                <Archive size={14.5} strokeWidth={1.7} />
                <span>归档箱</span>
              </span>
            </button>
          )}

          <button
            type="button"
            className={`rail-nav-item ${activeView === 'attachments' ? 'active' : ''}`}
            onClick={() => handleNav('attachments')}
          >
            <span className="rail-nav-left">
              <FileStack size={14.5} strokeWidth={1.7} />
              <span>图片与附件</span>
            </span>
          </button>

          {showDocs && (
            <a href="/docs.html" className="rail-nav-item">
              <span className="rail-nav-left">
                <BookOpen size={14.5} strokeWidth={1.7} />
                <span>长文档库</span>
              </span>
            </a>
          )}
        </nav>

        {activeView !== 'attachments' && (
          <div className="bento-mini-stats" aria-label="类型速览">
            {MINI_STAT_KINDS.map((kind) => {
              const count = kindCounts[kind] || 0;
              const isSelected = activeKind === kind;
              return (
                <button
                  key={kind}
                  type="button"
                  className={`bento-mini-tile ${isSelected ? 'active' : ''}`}
                  onClick={() => {
                    onSelectKind(isSelected ? 'all' : kind);
                    onCloseMobile();
                  }}
                >
                  <span className="bento-mini-top">
                    <span>{KIND_LABELS[kind]}</span>
                    <span className={`kind-dot ${kind}`} aria-hidden="true" />
                  </span>
                  <span className="bento-mini-num">{count}</span>
                </button>
              );
            })}
          </div>
        )}

        {walkNote && (
          <section className="walk-card" aria-label="随机回顾">
            <div className="walk-head">
              <span className="walk-badge">
                <Compass size={11.5} />
                <span>随机回顾</span>
              </span>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 22, height: 22 }}
                onClick={onRefreshWalk}
                title="换一篇回顾"
                aria-label="换一篇回顾"
              >
                <RefreshCw size={12} />
              </button>
            </div>
            <button
              type="button"
              className="walk-snippet-btn"
              onClick={() => {
                onOpenWalkNote(walkNote);
                onCloseMobile();
              }}
              title="点击大窗重温此篇"
            >
              <div className="walk-snippet">
                {extractPreviewSnippet(walkNote.content, 76) || '[图片或附件记录]'}
              </div>
              <div className="walk-date tabular">{formatCardTime(walkNote.created_at)}</div>
            </button>
          </section>
        )}

        {showTags && (
          <section className="rail-tags" aria-label="标签">
            <div className="rail-section-head">
              <span>标签索引</span>
              {tags.length > 0 && <span className="tabular">{tags.length}</span>}
            </div>
            {tags.length === 0 ? (
              <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                写下 #标签 自动归档
              </div>
            ) : (
              <div className="rail-tags-wrap">
                {tags.map((tag) => (
                  <button
                    key={tag.name}
                    type="button"
                    className={`tag-pill-btn ${activeTag === tag.name ? 'active' : ''}`}
                    onClick={() => {
                      onSelectTag(activeTag === tag.name ? null : tag.name);
                      onSelectView('all');
                      onCloseMobile();
                    }}
                  >
                    <Hash size={10.5} />
                    <span>{tag.name}</span>
                    <span className="tag-pill-count">{tag.count}</span>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        <div className="rail-controls-block">
          <div className="atmo-row">
            <span className="atmo-label">主题 · {activeAtmoMeta.label}</span>
            <div className="atmo-dots" role="radiogroup" aria-label="工作台主题">
              {ATMOSPHERE_OPTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={atmosphere === item.id}
                  className={`atmo-dot-btn ${atmosphere === item.id ? 'active' : ''}`}
                  style={{ background: item.swatch }}
                  title={item.label}
                  aria-label={item.label}
                  onClick={() => onSelectAtmosphere(item.id)}
                />
              ))}
            </div>
          </div>

          <div className="rail-footer">
            <button
              type="button"
              className="font-pill-btn"
              onClick={onCycleFontStyle}
              title={`阅读字体：${activeFontMeta.label}（点击切换）`}
            >
              <Type size={11.5} />
              <span>{activeFontMeta.label}</span>
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <button
                type="button"
                className="icon-btn"
                onClick={onToggleTheme}
                title={resolvedTheme === 'dark' ? '切至极简晨光' : '切回暗夜模式'}
                aria-label="切换明暗"
              >
                {resolvedTheme === 'dark' ? <Sun size={14.5} /> : <Moon size={14.5} />}
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={onOpenSettings}
                title="偏好设置"
                aria-label="偏好设置"
              >
                <Settings size={14.5} />
              </button>
              <button
                type="button"
                className="icon-btn danger"
                onClick={onLogout}
                title="退出登录"
                aria-label="退出登录"
              >
                <LogOut size={14.5} />
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
