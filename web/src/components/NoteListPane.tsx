import React, { useMemo } from 'react';
import { Hash, Menu, Merge, PenSquare, RefreshCw, Search, X } from 'lucide-react';
import type { Note } from '../types/memo';
import { extractPreviewSnippet } from '../lib/markdown';
import { formatCardTime } from '../lib/time';

interface NoteListPaneProps {
  notes: Note[];
  loading: boolean;
  hasMore: boolean;
  selectedNoteId: number | null;
  creatingNew: boolean;
  searchInput: string;
  onChangeSearchInput: (val: string) => void;
  activeTag: string | null;
  onClearTag: () => void;
  mergeMode: boolean;
  mergeIds: number[];
  onToggleMergeMode: () => void;
  onToggleMergeSelect: (id: number) => void;
  onExecuteMerge: () => void;
  onSelectNote: (note: Note) => void;
  onStartNew: () => void;
  onLoadMore: () => void;
  onRefresh: () => void;
  onOpenMobileNav: () => void;
  mobileHidden: boolean;
}

function getTitleAndExcerpt(content: string): { title: string; excerpt: string } {
  const lines = content
    .split('\n')
    .map((l) => l.replace(/^#+\s*/, '').trim())
    .filter(Boolean);
  const first = lines[0] || '[无标题随记]';
  const rest = lines.slice(1).join(' ');
  return {
    title: first.length > 42 ? `${first.slice(0, 42)}…` : first,
    excerpt: extractPreviewSnippet(rest || content, 88),
  };
}

export const NoteListPane: React.FC<NoteListPaneProps> = ({
  notes,
  loading,
  hasMore,
  selectedNoteId,
  creatingNew,
  searchInput,
  onChangeSearchInput,
  activeTag,
  onClearTag,
  mergeMode,
  mergeIds,
  onToggleMergeMode,
  onToggleMergeSelect,
  onExecuteMerge,
  onSelectNote,
  onStartNew,
  onLoadMore,
  onRefresh,
  onOpenMobileNav,
  mobileHidden,
}) => {
  const grouped = useMemo(() => {
    const result: Array<{ kind: 'month'; key: string; label: string } | { kind: 'note'; note: Note }> = [];
    let lastGroup = '';
    let hasPinned = false;

    for (const note of notes) {
      if (note.is_pinned) {
        if (!hasPinned) {
          result.push({ kind: 'month', key: 'm-pinned', label: '置顶' });
          hasPinned = true;
        }
        result.push({ kind: 'note', note });
        continue;
      }

      const d = new Date(note.updated_at);
      const label = `${d.getFullYear()} · ${d.getMonth() + 1} 月`;
      if (label !== lastGroup) {
        result.push({ kind: 'month', key: `m-${label}`, label });
        lastGroup = label;
      }
      result.push({ kind: 'note', note });
    }
    return result;
  }, [notes]);

  return (
    <section
      className={`studio-list-pane ${mobileHidden ? 'mobile-hidden' : ''}`}
      aria-label="笔记列表"
    >
      <div className="list-topbar">
        <button
          type="button"
          className="icon-btn mobile-only"
          onClick={onOpenMobileNav}
          aria-label="打开目录"
        >
          <Menu size={17} />
        </button>

        <div className="list-search-box">
          <Search size={13.5} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
          <input
            type="text"
            className="list-search-input"
            value={searchInput}
            onChange={(e) => onChangeSearchInput(e.target.value)}
            placeholder="检索笔记或文件名…"
          />
          {searchInput && (
            <button
              type="button"
              className="icon-btn"
              style={{ width: 20, height: 20 }}
              onClick={() => onChangeSearchInput('')}
              aria-label="清空搜索"
            >
              <X size={12} />
            </button>
          )}
        </div>

        <button
          type="button"
          className="icon-btn"
          title="刷新"
          onClick={onRefresh}
        >
          <RefreshCw size={14} />
        </button>

        <button
          type="button"
          className="btn btn-seal"
          style={{ height: 30, padding: '0 10px' }}
          title="写新笔记 (⌘K 可搜)"
          onClick={onStartNew}
        >
          <PenSquare size={13.5} />
          <span>新建</span>
        </button>
      </div>

      {(activeTag || mergeMode) && (
        <div className="list-filter-strip">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {activeTag && (
              <span className="filter-tag-badge">
                <Hash size={12} />
                <span>{activeTag}</span>
                <button type="button" onClick={onClearTag} aria-label="清除标签">
                  <X size={12} />
                </button>
              </span>
            )}
            {mergeMode && (
              <span>
                {mergeIds.length === 2
                  ? `准备将 #${mergeIds[1]} 并入 #${mergeIds[0]}`
                  : `已勾选 ${mergeIds.length}/2 条`}
              </span>
            )}
          </div>

          {mergeMode && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                className="btn btn-primary"
                style={{ height: 24, padding: '0 8px', fontSize: 11.5 }}
                disabled={mergeIds.length !== 2}
                onClick={onExecuteMerge}
              >
                <Merge size={12} /> 合并
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ height: 24, padding: '0 6px', fontSize: 11.5 }}
                onClick={onToggleMergeMode}
              >
                退出
              </button>
            </div>
          )}
        </div>
      )}

      <div className="note-list-scroll" role="listbox" aria-label="笔记索引">
        {loading && notes.length === 0 ? (
          <div className="empty-state">
            <p>正在翻开笔记…</p>
          </div>
        ) : notes.length === 0 ? (
          <div className="empty-state">
            <p>{searchInput || activeTag ? '没有匹配的记录' : '尚无笔记，点击右上角「新建」开始记录'}</p>
          </div>
        ) : (
          grouped.map((entry) => {
            if (entry.kind === 'month') {
              return (
                <div key={entry.key} className="list-month-label">
                  {entry.label}
                </div>
              );
            }
            const n = entry.note;
            const { title, excerpt } = getTitleAndExcerpt(n.content);
            const active = !creatingNew && selectedNoteId === n.id;
            return (
              <div
                key={n.id}
                id={`memo-row-${n.id}`}
                className={`note-row ${active ? 'active' : ''}`}
                onClick={() => onSelectNote(n)}
              >
                <div className="note-row-head">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                    {mergeMode && (
                      <input
                        type="checkbox"
                        checked={mergeIds.includes(n.id)}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => onToggleMergeSelect(n.id)}
                        style={{ accentColor: 'var(--seal-red)' }}
                      />
                    )}
                    <span className="note-row-title">{title}</span>
                  </div>
                  <span className="note-row-time">{formatCardTime(n.updated_at)}</span>
                </div>

                <div className="note-row-excerpt">{excerpt}</div>

                {(Boolean(n.is_pinned) || Boolean(n.is_favorited) || (n.files?.length ?? 0) > 0) && (
                  <div className="note-row-meta">
                    {Boolean(n.is_pinned) && <span className="note-row-seal">置顶</span>}
                    {Boolean(n.is_favorited) && <span>收藏</span>}
                    {(n.files?.length ?? 0) > 0 && <span>{n.files.length} 个附件</span>}
                  </div>
                )}
              </div>
            );
          })
        )}

        {hasMore && (
          <div className="list-load-more">
            <button
              type="button"
              className="btn"
              style={{ width: '100%' }}
              disabled={loading}
              onClick={onLoadMore}
            >
              {loading ? '加载中…' : '继续加载更早记录'}
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
