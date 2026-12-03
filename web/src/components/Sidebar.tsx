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
  Settings,
  Star,
  Sun,
  Type,
  X,
} from 'lucide-react';
import type { Note, Stats, TagInfo, UserSettings } from '../types/memo';
import { FONT_OPTIONS, type FontStyle, type ResolvedTheme } from '../lib/theme';
import { extractPreviewSnippet } from '../lib/markdown';
import { formatCardTime } from '../lib/time';

export type NavView = 'all' | 'favorites' | 'archived' | 'attachments';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  activeTag: string | null;
  onSelectTag: (tag: string | null) => void;
  stats: Stats | null;
  tags: TagInfo[];
  settings: UserSettings | null;
  walkNote: Note | null;
  onRefreshWalk: () => void;
  onOpenWalkNote: (note: Note) => void;
  resolvedTheme: ResolvedTheme;
  fontStyle: FontStyle;
  onToggleTheme: () => void;
  onCycleFontStyle: () => void;
  onOpenSettings: () => void;
  onLogout: () => void;
}

function getTimeGreeting(): string {
  const h = new Date().getHours();
  if (h < 6) return '夜深了，记下此刻安静的思绪';
  if (h < 11) return '早安，记下新的一天';
  if (h < 14) return '午安，留住此刻灵感';
  if (h < 18) return '午后，喝杯茶写点随记';
  return '晚安，整理今日思绪';
}

export const Sidebar: React.FC<SidebarProps> = ({
  mobileOpen,
  onCloseMobile,
  activeView,
  onSelectView,
  activeTag,
  onSelectTag,
  stats,
  tags,
  settings,
  walkNote,
  onRefreshWalk,
  onOpenWalkNote,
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
  const greeting = getTimeGreeting();

  const handleNav = (view: NavView) => {
    onSelectView(view);
    onCloseMobile();
  };

  return (
    <>
      <div className={`drawer-scrim ${mobileOpen ? 'open' : ''}`} onClick={onCloseMobile} />
      <aside className={`rail-panel ${mobileOpen ? 'mobile-open' : ''}`} aria-label="手账侧栏">
        <div className="rail-masthead">
          <div className="rail-brand-top">
            <a href="/" className="brand">
              <span className="seal-dot" aria-hidden="true" />
              <span>Memos</span>
            </a>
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
          <div className="rail-greeting">{greeting}</div>
          <div className="rail-stats-line tabular">
            {stats ? `${stats.memos} 篇手账 · ${tags.length} 个标签` : '个人手账空间'}
          </div>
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
              <Inbox size={15.5} strokeWidth={1.7} />
              <span>全部手账</span>
            </span>
            {stats && <span className="rail-nav-count tabular">{stats.memos}</span>}
          </button>

          {showFavorites && (
            <button
              type="button"
              className={`rail-nav-item ${activeView === 'favorites' ? 'active' : ''}`}
              onClick={() => handleNav('favorites')}
            >
              <span className="rail-nav-left">
                <Star size={15.5} strokeWidth={1.7} />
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
                <Archive size={15.5} strokeWidth={1.7} />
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
              <FileStack size={15.5} strokeWidth={1.7} />
              <span>图片与附件</span>
            </span>
          </button>

          {showDocs && (
            <a href="/docs.html" className="rail-nav-item">
              <span className="rail-nav-left">
                <BookOpen size={15.5} strokeWidth={1.7} />
                <span>长文档库</span>
              </span>
            </a>
          )}
        </nav>

        {walkNote && (
          <section className="walk-card" aria-label="随机漫步">
            <div className="walk-head">
              <span className="walk-badge">
                <Compass size={12} />
                <span>随机漫步</span>
              </span>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 24, height: 24 }}
                onClick={onRefreshWalk}
                title="换一篇回顾"
                aria-label="换一篇回顾"
              >
                <RefreshCw size={12.5} />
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
                {extractPreviewSnippet(walkNote.content, 84) || '[图片或附件记录]'}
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
              <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                写下 #标签 即可自动归类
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
                    <Hash size={11} />
                    <span>{tag.name}</span>
                    <span className="tag-pill-count tabular">{tag.count}</span>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        <div className="rail-footer">
          <button
            type="button"
            className="font-pill-btn"
            onClick={onCycleFontStyle}
            title={`阅读字体：${activeFontMeta.label}（点击切换）`}
          >
            <Type size={12} />
            <span>{activeFontMeta.label}</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <button
              type="button"
              className="icon-btn"
              onClick={onToggleTheme}
              title={resolvedTheme === 'dark' ? '切换日光瓷白' : '切换墨砚暗夜'}
              aria-label="切换主题"
            >
              {resolvedTheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={onOpenSettings}
              title="偏好设置"
              aria-label="偏好设置"
            >
              <Settings size={15} />
            </button>
            <button
              type="button"
              className="icon-btn danger"
              onClick={onLogout}
              title="退出登录"
              aria-label="退出登录"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
