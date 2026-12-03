import React from 'react';
import {
  Archive,
  BookOpen,
  FileStack,
  Inbox,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Star,
  Sun,
  Type,
  X,
} from 'lucide-react';
import type { Stats, UserSettings } from '../types/memo';
import {
  ATMOSPHERE_OPTIONS,
  FONT_OPTIONS,
  type AtmosphereId,
  type FontStyle,
  type ResolvedTheme,
} from '../lib/theme';

export type NavView = 'all' | 'favorites' | 'archived' | 'attachments';

interface TopNavbarProps {
  mobileOpen: boolean;
  onOpenMobile: () => void;
  onCloseMobile: () => void;
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  onClearFilters: () => void;
  stats: Stats | null;
  settings: UserSettings | null;
  searchInput: string;
  onChangeSearchInput: (val: string) => void;
  onClearSearch: () => void;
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

export const TopNavbar: React.FC<TopNavbarProps> = ({
  mobileOpen,
  onOpenMobile,
  onCloseMobile,
  activeView,
  onSelectView,
  onClearFilters,
  stats,
  settings,
  searchInput,
  onChangeSearchInput,
  onClearSearch,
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
  const activeFontMeta = FONT_OPTIONS.find((f) => f.id === fontStyle) || FONT_OPTIONS[0];

  const handleNav = (view: NavView) => {
    onSelectView(view);
    onCloseMobile();
  };

  const renderLinks = (inDrawer: boolean) => (
    <>
      <button
        type="button"
        className={`top-nav-pill ${activeView === 'all' ? 'active' : ''}`}
        style={inDrawer ? { width: '100%', justifyContent: 'space-between' } : undefined}
        onClick={() => {
          onClearFilters();
          handleNav('all');
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Inbox size={14.5} />
          <span>全部画廊</span>
        </span>
        {stats && <span className="top-nav-count tabular">{stats.memos}</span>}
      </button>

      {showFavorites && (
        <button
          type="button"
          className={`top-nav-pill ${activeView === 'favorites' ? 'active' : ''}`}
          style={inDrawer ? { width: '100%', justifyContent: 'flex-start' } : undefined}
          onClick={() => handleNav('favorites')}
        >
          <Star size={14.5} />
          <span>珍藏</span>
        </button>
      )}

      {showArchive && (
        <button
          type="button"
          className={`top-nav-pill ${activeView === 'archived' ? 'active' : ''}`}
          style={inDrawer ? { width: '100%', justifyContent: 'flex-start' } : undefined}
          onClick={() => handleNav('archived')}
        >
          <Archive size={14.5} />
          <span>归档</span>
        </button>
      )}

      <button
        type="button"
        className={`top-nav-pill ${activeView === 'attachments' ? 'active' : ''}`}
        style={inDrawer ? { width: '100%', justifyContent: 'flex-start' } : undefined}
        onClick={() => handleNav('attachments')}
      >
        <FileStack size={14.5} />
        <span>附件库</span>
      </button>

      {showDocs && (
        <a
          href="/docs.html"
          className="top-nav-pill"
          style={inDrawer ? { width: '100%', justifyContent: 'flex-start' } : undefined}
        >
          <BookOpen size={14.5} />
          <span>长文档</span>
        </a>
      )}
    </>
  );

  return (
    <>
      <header className="top-navbar">
        <div className="top-navbar-inner">
          <div className="top-nav-left">
            <button
              type="button"
              className="icon-btn mobile-only"
              onClick={onOpenMobile}
              aria-label="打开导航"
            >
              <Menu size={18} />
            </button>

            <a href="/" className="brand">
              <span className="brand-mark" aria-hidden="true">M</span>
              <span>Memos</span>
            </a>

            <nav className="top-nav-links desktop-nav-only" aria-label="主导航">
              {renderLinks(false)}
            </nav>
          </div>

          <div className="top-nav-center">
            <div className="stage-search">
              <Search size={14} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
              <input
                type="text"
                className="stage-search-input"
                value={searchInput}
                onChange={(e) => onChangeSearchInput(e.target.value)}
                placeholder="检索灵感、网址、IP 或文件名…"
              />
              {searchInput ? (
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 22, height: 22 }}
                  onClick={onClearSearch}
                  aria-label="清除搜索"
                >
                  <X size={13} />
                </button>
              ) : (
                <button
                  type="button"
                  className="kbd"
                  onClick={onOpenCommandPalette}
                  title="打开全局命令面板 (⌘K)"
                >
                  ⌘K
                </button>
              )}
            </div>
          </div>

          <div className="top-nav-right">
            <div className="atmo-dots desktop-nav-only" role="radiogroup" aria-label="画廊主题">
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

            <button
              type="button"
              className="font-pill-btn desktop-nav-only"
              onClick={onCycleFontStyle}
              title={`阅读字体：${activeFontMeta.label}（点击切换）`}
            >
              <Type size={12} />
              <span>{activeFontMeta.label}</span>
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={onToggleTheme}
              title={resolvedTheme === 'dark' ? '切至浅色模式' : '切至静夜墨蓝'}
              aria-label="切换明暗"
            >
              {resolvedTheme === 'dark' ? <Sun size={15.5} /> : <Moon size={15.5} />}
            </button>

            <button
              type="button"
              className="icon-btn desktop-nav-only"
              onClick={onOpenSettings}
              title="偏好设置"
              aria-label="偏好设置"
            >
              <Settings size={15.5} />
            </button>

            <button
              type="button"
              className="icon-btn danger desktop-nav-only"
              onClick={onLogout}
              title="退出登录"
              aria-label="退出登录"
            >
              <LogOut size={15.5} />
            </button>
          </div>
        </div>
      </header>

      <div className={`drawer-scrim ${mobileOpen ? 'open' : ''}`} onClick={onCloseMobile} />
      <aside className={`mobile-drawer ${mobileOpen ? 'open' : ''}`} aria-label="移动导航">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <span className="brand">
            <span className="brand-mark" aria-hidden="true">M</span>
            <span>Memos</span>
          </span>
          <button type="button" className="icon-btn" onClick={onCloseMobile} aria-label="关闭">
            <X size={16} />
          </button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {renderLinks(true)}
        </div>
        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 12, borderTop: '1px solid var(--border-warm)' }}>
          <div className="atmo-dots" style={{ justifyContent: 'center' }}>
            {ATMOSPHERE_OPTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`atmo-dot-btn ${atmosphere === item.id ? 'active' : ''}`}
                style={{ background: item.swatch }}
                title={item.label}
                aria-label={item.label}
                onClick={() => onSelectAtmosphere(item.id)}
              />
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <button type="button" className="font-pill-btn" onClick={onCycleFontStyle}>
              <Type size={12} />
              <span>{activeFontMeta.label}</span>
            </button>
            <div style={{ display: 'flex', gap: 4 }}>
              <button type="button" className="icon-btn" onClick={() => { onOpenSettings(); onCloseMobile(); }}>
                <Settings size={15} />
              </button>
              <button type="button" className="icon-btn danger" onClick={onLogout}>
                <LogOut size={15} />
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
