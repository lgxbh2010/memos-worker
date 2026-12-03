import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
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
import type { Note, UserSettings } from '../types/memo';
import { api } from '../lib/api';
import { toggleTaskAtIndex } from '../lib/markdown';
import { formatBytes, formatCardTime } from '../lib/time';
import { MarkdownBody } from './MarkdownBody';

interface JournalCardProps {
  note: Note;
  settings: UserSettings | null;
  mergeMode: boolean;
  mergeSelected: boolean;
  onToggleMergeSelect: (id: number) => void;
  onOpenReader: (note: Note, startEdit?: boolean) => void;
  onTagClick: (tag: string) => void;
  onImageClick: (src: string, all: string[]) => void;
  onNoteUpdated: (note: Note) => void;
  onNoteDeleted: (id: number) => void;
  onOpenShare: (note: Note) => void;
  onNotify: (msg: string, kind?: 'info' | 'error') => void;
}

export const JournalCard: React.FC<JournalCardProps> = ({
  note,
  settings,
  mergeMode,
  mergeSelected,
  onToggleMergeSelect,
  onOpenReader,
  onTagClick,
  onImageClick,
  onNoteUpdated,
  onNoteDeleted,
  onOpenShare,
  onNotify,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isOverflowing, setIsOverflowing] = useState(false);

  const bodyRef = useRef<HTMLDivElement>(null);
  const menuWrapRef = useRef<HTMLDivElement>(null);

  const isPinned = Boolean(note.is_pinned);
  const isFavorited = Boolean(note.is_favorited);
  const isArchived = Boolean(note.is_archived);

  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    const measure = () => {
      setIsOverflowing(el.scrollHeight > 336);
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, [note.content]);

  useEffect(() => {
    if (!menuOpen) {
      setConfirmDelete(false);
      return;
    }
    const onOutside = (e: MouseEvent) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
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
      onNotify(isFavorited ? '已取消珍藏' : '已收入珍藏');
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
      onNotify('文件公开链接已复制');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '生成失败', 'error');
    }
  };

  return (
    <article
      className={`journal-card ${mergeSelected ? 'merge-selected' : ''}`}
      onClick={mergeMode ? () => onToggleMergeSelect(note.id) : undefined}
      style={mergeMode ? { cursor: 'pointer' } : undefined}
    >
      <header className="journal-card-head">
        <div className="journal-card-badges">
          <span className="journal-date-text tabular">{formatCardTime(note.updated_at)}</span>
          {isPinned && (
            <span className="kicker-pill pin">
              <Pin size={10} /> 置顶
            </span>
          )}
          {isFavorited && (
            <span className="kicker-pill fav">
              <Star size={10} /> 珍藏
            </span>
          )}
        </div>

        {mergeMode ? (
          <span className={`merge-check-ring ${mergeSelected ? 'checked' : ''}`}>
            <Check size={13} />
          </span>
        ) : (
          <div className={`journal-card-actions ${menuOpen ? 'open' : ''}`} ref={menuWrapRef}>
            <button
              type="button"
              className="icon-btn"
              title="大窗阅读"
              onClick={() => onOpenReader(note, false)}
            >
              <Maximize2 size={13.5} />
            </button>
            <button
              type="button"
              className="icon-btn"
              title="编辑"
              onClick={() => onOpenReader(note, true)}
            >
              <Pencil size={13.5} />
            </button>
            <button
              type="button"
              className="icon-btn"
              title="复制 Markdown 原文"
              onClick={() => void handleCopyMarkdown()}
            >
              <Copy size={13.5} />
            </button>
            <button
              type="button"
              className={`icon-btn ${menuOpen ? 'active' : ''}`}
              title="更多操作"
              onClick={() => setMenuOpen((v) => !v)}
            >
              <MoreHorizontal size={14.5} />
            </button>

            {menuOpen && (
              <div className="memo-menu-popover" role="menu">
                {settings?.enablePinning !== false && (
                  <button
                    type="button"
                    className="memo-menu-item"
                    onClick={() => void handleTogglePin()}
                  >
                    <Pin size={14} />
                    <span>{isPinned ? '取消置顶' : '置顶手账'}</span>
                  </button>
                )}
                {settings?.showFavorites !== false && (
                  <button
                    type="button"
                    className="memo-menu-item"
                    onClick={() => void handleToggleFav()}
                  >
                    <Star size={14} />
                    <span>{isFavorited ? '移出珍藏' : '收入珍藏'}</span>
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
                  <button
                    type="button"
                    className="memo-menu-item"
                    onClick={() => void handleToggleArchive()}
                  >
                    {isArchived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                    <span>{isArchived ? '移出归档箱' : '移入归档箱'}</span>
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
                    <span>删除此笔记</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </header>

      <div
        ref={bodyRef}
        className={`journal-card-body ${isOverflowing ? 'clamped' : ''}`}
        onDoubleClick={() => {
          if (!mergeMode) onOpenReader(note, true);
        }}
      >
        <MarkdownBody
          content={note.content}
          onTagClick={onTagClick}
          onToggleTask={(idx) => void handleToggleTask(idx)}
          onImageClick={onImageClick}
          onCopySuccess={() => onNotify('代码已复制')}
        />
        {isOverflowing && (
          <div className="journal-card-fade">
            <button
              type="button"
              className="read-more-link"
              onClick={(e) => {
                e.stopPropagation();
                onOpenReader(note, false);
              }}
            >
              <span>阅读全文</span>
              <ArrowRight size={13.5} />
            </button>
          </div>
        )}
      </div>

      {note.files && note.files.length > 0 && (
        <div className="memo-attachments" onClick={(e) => e.stopPropagation()}>
          {note.files.map((file) => (
            <div key={file.id} className="attachment-pill">
              <Paperclip size={13} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {file.name}
              </span>
              <span className="tabular" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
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
    </article>
  );
};
