import React from 'react';
import {
  Archive,
  BookOpen,
  FileStack,
  Hash,
  Inbox,
  LogOut,
  Moon,
  Settings,
  Star,
  Sun,
  Type,
  X,
} from 'lucide-react';
import type { Stats, TagInfo, UserSettings } from '../types/memo';
import { FONT_OPTIONS, type FontStyle, type ResolvedTheme } from '../lib/theme';

export type NavView = 'all' | 'favorites' | 'archived' | 'attachments';

interface SidebarProps {
  desktopCollapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  activeTag: string | null;
  onSelectTag: (tag: string | null) => void;
  stats: Stats | null;
  tags: TagInfo[];
  settings: UserSettings | null;
  resolvedTheme: ResolvedTheme;
  fontStyle: FontStyle;
  onToggleTheme: () => void;
  onCycleFontStyle: () => void;
  onOpenSettings: () => void;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  desktopCollapsed,
  mobileOpen,
  onCloseMobile,
  activeView,
  onSelectView,
  activeTag,
  onSelectTag,
  stats,
  tags,
  settings,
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

  const handleNav = (view: NavView) => {
    onSelectView(view);
    onCloseMobile();
  };

  return (
    <>
      <div className={`drawer-scrim ${mobileOpen ? 'open' : ''}`} onClick={onCloseMobile} />
      <aside
        className={`studio-nav ${desktopCollapsed ? 'desktop-collapsed' : ''} ${
          mobileOpen ? 'mobile-open' : ''
        }`}
        aria-label="书房目录"
      >
        <div className="nav-header">
          <div className="brand">
            <span className="seal-dot" aria-hidden="true" />
            <span>Memos</span>
          </div>
          {mobileOpen && (
            <button
              type="button"
              className="icon-btn"
              onClick={onCloseMobile}
              aria-label="收起目录"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="nav-scroll">
          <nav className="nav-group" aria-label="视图">
            <button
              type="button"
              className={`nav-item ${activeView === 'all' && !activeTag ? 'active' : ''}`}
              onClick={() => {
                onSelectTag(null);
                handleNav('all');
              }}
            >
              <span className="nav-item-left">
                <Inbox size={14.5} strokeWidth={1.6} />
                <span className="nav-item-label">全部笔记</span>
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
                  <Star size={14.5} strokeWidth={1.6} />
                  <span className="nav-item-label">收藏夹</span>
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
                  <Archive size={14.5} strokeWidth={1.6} />
                  <span className="nav-item-label">归档箱</span>
                </span>
              </button>
            )}

            <button
              type="button"
              className={`nav-item ${activeView === 'attachments' ? 'active' : ''}`}
              onClick={() => handleNav('attachments')}
            >
              <span className="nav-item-left">
                <FileStack size={14.5} strokeWidth={1.6} />
                <span className="nav-item-label">图片与附件</span>
              </span>
            </button>

            {showDocs && (
              <a href="/docs.html" className="nav-item">
                <span className="nav-item-left">
                  <BookOpen size={14.5} strokeWidth={1.6} />
                  <span className="nav-item-label">长文档库</span>
                </span>
              </a>
            )}
          </nav>

          {showTags && (
            <div className="nav-group">
              <div className="nav-section-title">
                <span>标签</span>
                {tags.length > 0 && <span className="mono">{tags.length}</span>}
              </div>
              {tags.length === 0 ? (
                <div style={{ padding: '2px 10px', fontSize: 12, color: 'var(--ink-muted)' }}>
                  写下 #标签 自动归档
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
                      onCloseMobile();
                    }}
                  >
                    <span className="nav-item-left">
                      <Hash size={13.5} strokeWidth={1.6} />
                      <span className="nav-item-label">{tag.name}</span>
                    </span>
                    <span className="nav-count">{tag.count}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <div className="nav-footer">
          <button
            type="button"
            className="font-pill-btn"
            onClick={onCycleFontStyle}
            title={`阅读字体：${activeFontMeta.label}（点击切换）`}
          >
            <Type size={11.5} />
            <span>{activeFontMeta.short}</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <button
              type="button"
              className="icon-btn"
              onClick={onToggleTheme}
              title={resolvedTheme === 'dark' ? '浅色和纸' : '深色炭纸'}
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
      </aside>
    </>
  );
};
