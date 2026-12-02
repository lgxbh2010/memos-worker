import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Check,
  Copy,
  Download,
  ExternalLink,
  Link2,
  Paperclip,
  Pencil,
  Pin,
  Share2,
  Star,
  Trash2,
} from 'lucide-react';
import type { Note, TagInfo, UserSettings } from '../types/memo';
import { formatBytes, formatFullTime, formatRelativeTime } from '../lib/time';
import { toggleTaskAtIndex } from '../lib/markdown';
import { api } from '../lib/api';
import { Composer } from './Composer';
import { MarkdownBody } from './MarkdownBody';

interface MemoCardProps {
  note: Note;
  tags: TagInfo[];
  settings: UserSettings | null;
  mergeMode: boolean;
  mergeSelected: boolean;
  onToggleMergeSelect: (id: number) => void;
  onTagClick: (tag: string) => void;
  onImageClick: (src: string, all: string[]) => void;
  onNoteUpdated: (note: Note) => void;
  onNoteDeleted: (id: number) => void;
  onOpenShare: (note: Note) => void;
  onNotify: (msg: string, kind?: 'info' | 'error') => void;
}

export const MemoCard: React.FC<MemoCardProps> = ({
  note,
  tags,
  settings,
  mergeMode,
  mergeSelected,
  onToggleMergeSelect,
  onTagClick,
  onImageClick,
  onNoteUpdated,
  onNoteDeleted,
  onOpenShare,
  onNotify,
}) => {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [needsCollapse, setNeedsCollapse] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  const isPinned = Boolean(note.is_pinned);
  const isFavorited = Boolean(note.is_favorited);
  const isArchived = Boolean(note.is_archived);
  const truncationEnabled = Boolean(settings?.enableContentTruncation);

  useEffect(() => {
    if (!truncationEnabled || editing) {
      setNeedsCollapse(false);
      return;
    }
    const el = bodyRef.current;
    if (el && el.scrollHeight > 275) {
      setNeedsCollapse(true);
    } else {
      setNeedsCollapse(false);
    }
  }, [note.content, truncationEnabled, editing]);

  const handleTogglePin = async () => {
    try {
      const updated = await api.updateNote(note.id, { isPinned: !isPinned });
      onNoteUpdated(updated);
      onNotify(isPinned ? '已取消置顶' : '已置顶');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '操作失败', 'error');
    }
  };

  const handleToggleFav = async () => {
    try {
      const updated = await api.updateNote(note.id, { isFavorited: !isFavorited });
      onNoteUpdated(updated);
      onNotify(isFavorited ? '已取消收藏' : '已收藏');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '操作失败', 'error');
    }
  };

  const handleToggleArchive = async () => {
    try {
      await api.updateNote(note.id, { isArchived: !isArchived });
      onNoteDeleted(note.id);
      onNotify(isArchived ? '已移出归档箱' : '已归档');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '操作失败', 'error');
    }
  };

  const handleDelete = async () => {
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
            {formatRelativeTime(note.updated_at)}
          </time>
          {isPinned && (
            <span className="memo-badge pin">
              <Pin size={11} /> 置顶
            </span>
          )}
          {isFavorited && (
            <span className="memo-badge fav">
              <Star size={11} /> 收藏
            </span>
          )}
        </div>

        <div className="memo-actions">
          {!editing && (
            <>
              <button
                type="button"
                className="icon-btn"
                title="编辑"
                onClick={() => setEditing(true)}
              >
                <Pencil size={14} />
              </button>
              {settings?.enablePinning !== false && (
                <button
                  type="button"
                  className={`icon-btn ${isPinned ? 'pin-active' : ''}`}
                  title={isPinned ? '取消置顶' : '置顶'}
                  onClick={() => void handleTogglePin()}
                >
                  <Pin size={14} />
                </button>
              )}
              {settings?.showFavorites !== false && (
                <button
                  type="button"
                  className={`icon-btn ${isFavorited ? 'star-active' : ''}`}
                  title={isFavorited ? '取消收藏' : '收藏'}
                  onClick={() => void handleToggleFav()}
                >
                  <Star size={14} />
                </button>
              )}
              {settings?.enableSharing !== false && (
                <button
                  type="button"
                  className="icon-btn"
                  title="分享笔记"
                  onClick={() => onOpenShare(note)}
                >
                  <Share2 size={14} />
                </button>
              )}
              <button
                type="button"
                className="icon-btn"
                title="复制 Markdown 原文"
                onClick={() => void handleCopyMarkdown()}
              >
                <Copy size={14} />
              </button>
              {settings?.showArchive !== false && (
                <button
                  type="button"
                  className="icon-btn"
                  title={isArchived ? '恢复笔记' : '归档'}
                  onClick={() => void handleToggleArchive()}
                >
                  {isArchived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                </button>
              )}
              {confirmDelete ? (
                <button
                  type="button"
                  className="btn btn-danger"
                  style={{ height: 26, padding: '0 8px', fontSize: 12 }}
                  onClick={() => void handleDelete()}
                  onBlur={() => setConfirmDelete(false)}
                >
                  <Check size={12} /> 确认删除
                </button>
              ) : (
                <button
                  type="button"
                  className="icon-btn danger"
                  title="删除"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </>
          )}
        </div>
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
            <button
              type="button"
              className="expand-btn"
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? '收起内容' : '展开全文'}
            </button>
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
