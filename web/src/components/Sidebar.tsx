import React from 'react';
import {
  Archive,
  BookOpen,
  BookText,
  FileStack,
  Hash,
  Inbox,
  LogOut,
  Moon,
  Search,
  Settings,
  Star,
  Sun,
  Type,
  X,
} from 'lucide-react';
import type { Stats, TagInfo, UserSettings } from '../types/memo';
import {
  FONT_OPTIONS,
  PALETTE_OPTIONS,
  type FontStyle,
  type PaletteId,
  type ResolvedTheme,
} from '../lib/theme';

export type NavView = 'all' | 'favorites' | 'archived' | 'attachments';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  activeTag: string | null;
  onSelectTag: (tag: string | null) => void;
  hasSelectedDate: boolean;
  onClearDate: () => void;
  stats: Stats | null;
  tags: TagInfo[];
  settings: UserSettings | null;
  resolvedTheme: ResolvedTheme;
  palette: PaletteId;
  fontStyle: FontStyle;
  onToggleTheme: () => void;
  onChangePalette: (palette: PaletteId) => void;
  onCycleFontStyle: () => void;
  onOpenSearch: () => void;
  onOpenSettings: () => void;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  open,
  onClose,
  activeView,
  onSelectView,
  activeTag,
  onSelectTag,
  hasSelectedDate,
  onClearDate,
  stats,
  tags,
  settings,
  resolvedTheme,
  palette,
  fontStyle,
  onToggleTheme,
  onChangePalette,
  onCycleFontStyle,
  onOpenSearch,
  onOpenSettings,
  onLogout,
}) => {
  const showFavorites = settings?.showFavorites !== false;
  const showArchive = settings?.showArchive !== false;
  const showDocs = settings?.showDocs !== false;
  const showTags = settings?.showTags !== false;

  const activeFontMeta = FONT_OPTIONS.find((f) => f.id === fontStyle) || FONT_OPTIONS[0];

  const handleNav = (view: NavView) => {
    onSelectView(view);
    onClose();
  };

  return (
    <>
      <div className={`drawer-scrim ${open ? 'open' : ''}`} onClick={onClose} />
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="主导航">
        <div className="sidebar-header">
          <div className="brand">
            <span className="brand-mark">
              <BookText size={13.5} strokeWidth={1.8} />
            </span>
            <span>Memos</span>
          </div>
          {open && (
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="收起侧边栏"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="sidebar-scroll">
          <button type="button" className="search-trigger" onClick={onOpenSearch}>
            <span className="search-trigger-left">
              <Search size={13.5} strokeWidth={1.7} />
              <span>搜索…</span>
            </span>
            <kbd className="kbd">⌘K</kbd>
          </button>

          <nav className="nav-group" aria-label="视图切换">
            <button
              type="button"
              className={`nav-item ${activeView === 'all' && !activeTag && !hasSelectedDate ? 'active' : ''}`}
              onClick={() => {
                onSelectTag(null);
                onClearDate();
                handleNav('all');
              }}
            >
              <span className="nav-item-left">
                <Inbox size={14.5} strokeWidth={1.65} />
                <span className="nav-item-label">全部随记</span>
              </span>
              {stats && <span className="nav-count">{stats.memos}</span>}
            </button>

            {showFavorites && (
              <button
                type="button"
                className={`nav-item ${activeView === 'favorites' ? 'active' : ''}`}
                onClick={() => handleNav('favorites')}
              >
                <span className="nav-item-left">
                  <Star size={14.5} strokeWidth={1.65} />
                  <span className="nav-item-label">收藏</span>
                </span>
              </button>
            )}

            {showArchive && (
              <button
                type="button"
                className={`nav-item ${activeView === 'archived' ? 'active' : ''}`}
                onClick={() => handleNav('archived')}
              >
                <span className="nav-item-left">
                  <Archive size={14.5} strokeWidth={1.65} />
                  <span className="nav-item-label">归档</span>
                </span>
              </button>
            )}

            <button
              type="button"
              className={`nav-item ${activeView === 'attachments' ? 'active' : ''}`}
              onClick={() => handleNav('attachments')}
            >
              <span className="nav-item-left">
                <FileStack size={14.5} strokeWidth={1.65} />
                <span className="nav-item-label">图片与附件</span>
              </span>
            </button>

            {showDocs && (
              <a href="/docs.html" className="nav-item">
                <span className="nav-item-left">
                  <BookOpen size={14.5} strokeWidth={1.65} />
                  <span className="nav-item-label">长文档库</span>
                </span>
              </a>
            )}
          </nav>

          {showTags && (
            <div className="nav-group">
              <div className="nav-section-title">
                <span>标签索引</span>
                {tags.length > 0 && <span className="mono">{tags.length}</span>}
              </div>
              {tags.length === 0 ? (
                <div style={{ padding: '2px 8px', fontSize: 12, color: 'var(--text-muted)' }}>
                  写下 #标签 自动生成索引
                </div>
              ) : (
                tags.map((tag) => (
                  <button
                    key={tag.name}
                    type="button"
                    className={`nav-item ${activeTag === tag.name ? 'active' : ''}`}
                    onClick={() => {
                      onSelectTag(activeTag === tag.name ? null : tag.name);
                      onSelectView('all');
                      onClose();
                    }}
                  >
                    <span className="nav-item-left">
                      <Hash size={13.5} strokeWidth={1.65} />
                      <span className="nav-item-label">{tag.name}</span>
                    </span>
                    <span className="nav-count">{tag.count}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <div className="sidebar-footer">
          <div className="sidebar-appearance-row">
            <div className="palette-dots" role="group" aria-label="配色方案">
              {PALETTE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`palette-dot ${palette === opt.id ? 'active' : ''}`}
                  style={{ backgroundColor: opt.swatch }}
                  title={`配色：${opt.label}`}
                  aria-label={`切换配色为${opt.label}`}
                  onClick={() => onChangePalette(opt.id)}
                />
              ))}
            </div>

            <button
              type="button"
              className="font-pill-btn"
              onClick={onCycleFontStyle}
              title={`当前字体：${activeFontMeta.label}（点击切换）`}
            >
              <Type size={11.5} />
              <span>{activeFontMeta.label}</span>
            </button>
          </div>

          <div className="sidebar-bottom-row">
            <span className="stats-pill">
              {stats ? `${stats.memos} 条 · ${stats.tags} 标签` : '同步中'}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <button
                type="button"
                className="icon-btn"
                onClick={onToggleTheme}
                title={resolvedTheme === 'dark' ? '切换浅色主题' : '切换深色主题'}
                aria-label="切换主题"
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
