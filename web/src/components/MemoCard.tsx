import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Check,
  Copy,
  Download,
  ExternalLink,
  Link2,
  Maximize2,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Pin,
  Share2,
  Star,
  Trash2,
} from 'lucide-react';
import type { Note, TagInfo, UserSettings } from '../types/memo';
import { formatBytes, formatCardTime, formatFullTime } from '../lib/time';
import { toggleTaskAtIndex } from '../lib/markdown';
import { api } from '../lib/api';
import { Composer } from './Composer';
import { MarkdownBody } from './MarkdownBody';

interface MemoCardProps {
  note: Note;
  tags: TagInfo[];
  settings: UserSettings | null;
  defaultTruncate?: boolean;
  mergeMode: boolean;
  mergeSelected: boolean;
  onToggleMergeSelect: (id: number) => void;
  onTagClick: (tag: string) => void;
  onImageClick: (src: string, all: string[]) => void;
  onNoteUpdated: (note: Note) => void;
  onNoteDeleted: (id: number) => void;
  onOpenShare: (note: Note) => void;
  onOpenReader?: (note: Note) => void;
  onNotify: (msg: string, kind?: 'info' | 'error') => void;
}

export const MemoCard: React.FC<MemoCardProps> = ({
  note,
  tags,
  settings,
  defaultTruncate = false,
  mergeMode,
  mergeSelected,
  onToggleMergeSelect,
  onTagClick,
  onImageClick,
  onNoteUpdated,
  onNoteDeleted,
  onOpenShare,
  onOpenReader,
  onNotify,
}) => {
  const [editing, setEditing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [needsCollapse, setNeedsCollapse] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const menuWrapRef = useRef<HTMLDivElement>(null);

  const isPinned = Boolean(note.is_pinned);
  const isFavorited = Boolean(note.is_favorited);
  const isArchived = Boolean(note.is_archived);
  const truncationEnabled = defaultTruncate || Boolean(settings?.enableContentTruncation);

  useEffect(() => {
    if (!truncationEnabled || editing) {
      setNeedsCollapse(false);
      return;
    }
    const el = bodyRef.current;
    if (el && el.scrollHeight > 290) {
      setNeedsCollapse(true);
    } else {
      setNeedsCollapse(false);
    }
  }, [note.content, truncationEnabled, editing]);

  useEffect(() => {
    if (!menuOpen) {
      setConfirmDelete(false);
      return;
    }
    const handleOutside = (e: MouseEvent) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const handleTogglePin = async () => {
    setMenuOpen(false);
    try {
      const updated = await api.updateNote(note.id, { isPinned: !isPinned });
      onNoteUpdated(updated);
      onNotify(isPinned ? '已取消置顶' : '已置顶');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '操作失败', 'error');
    }
  };

  const handleToggleFav = async () => {
    setMenuOpen(false);
    try {
      const updated = await api.updateNote(note.id, { isFavorited: !isFavorited });
      onNoteUpdated(updated);
      onNotify(isFavorited ? '已取消收藏' : '已收藏');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '操作失败', 'error');
    }
  };

  const handleToggleArchive = async () => {
    setMenuOpen(false);
    try {
      await api.updateNote(note.id, { isArchived: !isArchived });
      onNoteDeleted(note.id);
      onNotify(isArchived ? '已移出归档箱' : '已归档');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '操作失败', 'error');
    }
  };

  const handleDelete = async () => {
    setMenuOpen(false);
    try {
      await api.deleteNote(note.id);
      onNoteDeleted(note.id);
      onNotify('笔记已删除');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '删除失败', 'error');
    }
  };

  const handleToggleTask = async (taskIndex: number) => {
    const nextContent = toggleTaskAtIndex(note.content, taskIndex);
    if (nextContent === note.content) return;
    try {
      const updated = await api.updateNote(note.id, {
        content: nextContent,
        updateTimestamp: false,
      });
      onNoteUpdated(updated);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '更新待办失败', 'error');
    }
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(note.content);
      onNotify('已复制 Markdown 原文');
    } catch {
      onNotify('复制失败', 'error');
    }
  };

  const handleShareAttachment = async (fileId: string) => {
    try {
      const res = await api.shareFile(note.id, fileId);
      await navigator.clipboard.writeText(res.url);
      onNotify('文件公开链接已复制到剪贴板');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '生成分享链接失败', 'error');
    }
  };

  return (
    <article
      id={`memo-${note.id}`}
      className={`memo-card ${isPinned ? 'pinned' : ''} ${mergeSelected ? 'merge-selected' : ''}`}
    >
      <div className="memo-head">
        <div className="memo-meta">
          {mergeMode && (
            <input
              type="checkbox"
              checked={mergeSelected}
              onChange={() => onToggleMergeSelect(note.id)}
              aria-label={`选择笔记 ${note.id} 用于合并`}
              style={{ accentColor: 'var(--accent)', width: 15, height: 15, cursor: 'pointer' }}
            />
          )}
          <time dateTime={new Date(note.updated_at).toISOString()} title={formatFullTime(note.updated_at)}>
            {formatCardTime(note.updated_at)}
          </time>
          {isPinned && (
            <span className="memo-badge pin">
              <Pin size={10} /> 置顶
            </span>
          )}
          {isFavorited && (
            <span className="memo-badge fav">
              <Star size={10} /> 收藏
            </span>
          )}
        </div>

        {!editing && (
          <div
            ref={menuWrapRef}
            className={`memo-actions-island ${menuOpen ? 'menu-open' : ''}`}
          >
            {onOpenReader && (
              <button
                type="button"
                className="icon-btn"
                title="专注阅读"
                aria-label="专注阅读"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenReader(note);
                }}
              >
                <Maximize2 size={13} strokeWidth={1.7} />
              </button>
            )}
            <button
              type="button"
              className="icon-btn"
              title="复制正文"
              aria-label="复制正文"
              onClick={() => void handleCopyMarkdown()}
            >
              <Copy size={13.5} strokeWidth={1.7} />
            </button>
            <button
              type="button"
              className="icon-btn"
              title="编辑"
              aria-label="编辑"
              onClick={() => {
                setMenuOpen(false);
                setEditing(true);
              }}
            >
              <Pencil size={13.5} strokeWidth={1.7} />
            </button>
            <button
              type="button"
              className={`icon-btn ${menuOpen ? 'active' : ''}`}
              title="更多操作"
              aria-label="更多操作"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <MoreHorizontal size={14} strokeWidth={1.8} />
            </button>

            {menuOpen && (
              <div className="memo-menu-popover" role="menu">
                {settings?.enablePinning !== false && (
                  <button type="button" className="memo-menu-item" onClick={() => void handleTogglePin()}>
                    <Pin size={14} />
                    <span>{isPinned ? '取消置顶' : '置顶笔记'}</span>
                  </button>
                )}
                {settings?.showFavorites !== false && (
                  <button type="button" className="memo-menu-item" onClick={() => void handleToggleFav()}>
                    <Star size={14} />
                    <span>{isFavorited ? '取消收藏' : '加入收藏'}</span>
                  </button>
                )}
                {settings?.enableSharing !== false && (
                  <button
                    type="button"
                    className="memo-menu-item"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenShare(note);
                    }}
                  >
                    <Share2 size={14} />
                    <span>公开分享</span>
                  </button>
                )}
                {settings?.showArchive !== false && (
                  <button type="button" className="memo-menu-item" onClick={() => void handleToggleArchive()}>
                    {isArchived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                    <span>{isArchived ? '移出归档' : '移入归档'}</span>
                  </button>
                )}
                <div className="memo-menu-sep" />
                {confirmDelete ? (
                  <button
                    type="button"
                    className="memo-menu-item danger"
                    onClick={() => void handleDelete()}
                  >
                    <Check size={14} />
                    <span>点击确认删除</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="memo-menu-item danger"
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 size={14} />
                    <span>删除笔记</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {editing ? (
        <Composer
          mode="edit"
          initialContent={note.content}
          existingFiles={note.files || []}
          tags={tags}
          settings={settings}
          onCancel={() => setEditing(false)}
          onNotify={onNotify}
          onSubmit={async ({ content, newFiles, filesToDelete, updateTimestamp }) => {
            const res = await api.updateNote(note.id, {
              content,
              newFiles,
              filesToDelete,
              updateTimestamp,
            });
            if (res.noteDeleted) {
              onNoteDeleted(note.id);
              onNotify('笔记内容已清空并删除');
            } else {
              onNoteUpdated(res);
              onNotify('已保存修改');
            }
            setEditing(false);
          }}
        />
      ) : (
        <>
          <div
            ref={bodyRef}
            className={`memo-body ${needsCollapse && !expanded ? 'collapsed' : ''}`}
            onDoubleClick={() => setEditing(true)}
          >
            <MarkdownBody
              content={note.content}
              onTagClick={onTagClick}
              onToggleTask={(idx) => void handleToggleTask(idx)}
              onImageClick={onImageClick}
              onCopySuccess={() => onNotify('代码已复制')}
            />
          </div>

          {needsCollapse && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
              <button
                type="button"
                className="expand-pill-btn"
                onClick={() => setExpanded((v) => !v)}
              >
                {expanded ? '收起内容' : '展开全文'}
              </button>
              {!expanded && onOpenReader && (
                <button
                  type="button"
                  className="expand-pill-btn subtle"
                  onClick={() => onOpenReader(note)}
                >
                  大窗阅读
                </button>
              )}
            </div>
          )}

          {note.files && note.files.length > 0 && (
            <div className="memo-attachments">
              {note.files.map((file) => (
                <div key={file.id} className="attachment-pill">
                  <Paperclip size={13} />
                  <span>{file.name}</span>
                  <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {formatBytes(file.size)}
                  </span>
                  <div className="attachment-pill-actions">
                    <a
                      href={`/api/files/${note.id}/${file.id}?preview=true`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="预览"
                    >
                      <ExternalLink size={13} />
                    </a>
                    <a href={`/api/files/${note.id}/${file.id}`} title="下载">
                      <Download size={13} />
                    </a>
                    <button
                      type="button"
                      title="复制公开分享链接"
                      onClick={() => void handleShareAttachment(file.id)}
                    >
                      <Link2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </article>
  );
};
