import React, { useEffect, useState } from 'react';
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
import { api } from '../lib/api';
import { extractPreviewSnippet, toggleTaskAtIndex } from '../lib/markdown';
import { formatBytes, formatCardTime, formatFullTime } from '../lib/time';
import { Composer } from './Composer';
import { MarkdownBody } from './MarkdownBody';

interface SplitViewProps {
  notes: Note[];
  tags: TagInfo[];
  settings: UserSettings | null;
  mergeMode: boolean;
  mergeIds: number[];
  onToggleMergeSelect: (id: number) => void;
  onTagClick: (tag: string) => void;
  onImageClick: (src: string, all: string[]) => void;
  onNoteUpdated: (note: Note) => void;
  onNoteDeleted: (id: number) => void;
  onOpenShare: (note: Note) => void;
  onNotify: (msg: string, kind?: 'info' | 'error') => void;
}

function getTitleAndExcerpt(content: string): { title: string; excerpt: string } {
  const lines = content
    .split('\n')
    .map((l) => l.replace(/^#+\s*/, '').trim())
    .filter(Boolean);
  const first = lines[0] || '[空笔记]';
  const rest = lines.slice(1).join(' ');
  return {
    title: first.length > 48 ? `${first.slice(0, 48)}…` : first,
    excerpt: extractPreviewSnippet(rest || content, 72),
  };
}

export const SplitView: React.FC<SplitViewProps> = ({
  notes,
  tags,
  settings,
  mergeMode,
  mergeIds,
  onToggleMergeSelect,
  onTagClick,
  onImageClick,
  onNoteUpdated,
  onNoteDeleted,
  onOpenShare,
  onNotify,
}) => {
  const [selectedId, setSelectedId] = useState<number | null>(() => notes[0]?.id ?? null);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (notes.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !notes.some((n) => n.id === selectedId)) {
      setSelectedId(notes[0].id);
      setEditing(false);
    }
  }, [notes, selectedId]);

  const activeNote = notes.find((n) => n.id === selectedId) || notes[0] || null;

  if (!activeNote) return null;

  const isPinned = Boolean(activeNote.is_pinned);
  const isFavorited = Boolean(activeNote.is_favorited);
  const isArchived = Boolean(activeNote.is_archived);

  const handleTogglePin = async () => {
    try {
      const updated = await api.updateNote(activeNote.id, { isPinned: !isPinned });
      onNoteUpdated(updated);
      onNotify(isPinned ? '已取消置顶' : '已置顶');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '操作失败', 'error');
    }
  };

  const handleToggleFav = async () => {
    try {
      const updated = await api.updateNote(activeNote.id, { isFavorited: !isFavorited });
      onNoteUpdated(updated);
      onNotify(isFavorited ? '已取消收藏' : '已收藏');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '操作失败', 'error');
    }
  };

  const handleToggleArchive = async () => {
    try {
      await api.updateNote(activeNote.id, { isArchived: !isArchived });
      onNoteDeleted(activeNote.id);
      onNotify(isArchived ? '已移出归档箱' : '已归档');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '操作失败', 'error');
    }
  };

  const handleDelete = async () => {
    try {
      await api.deleteNote(activeNote.id);
      onNoteDeleted(activeNote.id);
      setConfirmDelete(false);
      onNotify('笔记已删除');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '删除失败', 'error');
    }
  };

  const handleToggleTask = async (taskIndex: number) => {
    const nextContent = toggleTaskAtIndex(activeNote.content, taskIndex);
    if (nextContent === activeNote.content) return;
    try {
      const updated = await api.updateNote(activeNote.id, {
        content: nextContent,
        updateTimestamp: false,
      });
      onNoteUpdated(updated);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '更新待办失败', 'error');
    }
  };

  const handleShareAttachment = async (fileId: string) => {
    try {
      const res = await api.shareFile(activeNote.id, fileId);
      await navigator.clipboard.writeText(res.url);
      onNotify('文件公开链接已复制');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '生成失败', 'error');
    }
  };

  return (
    <div className="split-workspace">
      <div className="split-list" role="listbox" aria-label="笔记索引列表">
        {notes.map((n) => {
          const { title, excerpt } = getTitleAndExcerpt(n.content);
          const active = n.id === activeNote.id;
          return (
            <div
              key={n.id}
              id={`memo-${n.id}`}
              className={`split-list-item ${active ? 'active' : ''}`}
              onClick={() => {
                setSelectedId(n.id);
                setEditing(false);
                setConfirmDelete(false);
              }}
            >
              <div className="split-item-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                  {mergeMode && (
                    <input
                      type="checkbox"
                      checked={mergeIds.includes(n.id)}
                      onClick={(e) => e.stopPropagation()}
                      onChange={() => onToggleMergeSelect(n.id)}
                      style={{ accentColor: 'var(--accent)' }}
                    />
                  )}
                  <span className="split-item-title">{title}</span>
                </div>
                <span className="split-item-time">{formatCardTime(n.updated_at)}</span>
              </div>
              <div className="split-item-excerpt">{excerpt}</div>
              {(Boolean(n.is_pinned) || Boolean(n.is_favorited) || (n.files?.length ?? 0) > 0) && (
                <div className="split-item-badges">
                  {Boolean(n.is_pinned) && <span className="memo-badge pin">置顶</span>}
                  {Boolean(n.is_favorited) && <span className="memo-badge fav">收藏</span>}
                  {(n.files?.length ?? 0) > 0 && (
                    <span className="mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                      {n.files.length} 附件
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <article className="split-detail">
        <div className="split-detail-head">
          <div className="memo-meta">
            <time
              dateTime={new Date(activeNote.updated_at).toISOString()}
              title={formatFullTime(activeNote.updated_at)}
            >
              {formatFullTime(activeNote.updated_at)}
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
            <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
              <button
                type="button"
                className="icon-btn"
                title="编辑"
                onClick={() => setEditing(true)}
              >
                <Pencil size={14} />
              </button>
              <button
                type="button"
                className="icon-btn"
                title="复制原文"
                onClick={() => {
                  void navigator.clipboard.writeText(activeNote.content);
                  onNotify('已复制 Markdown 原文');
                }}
              >
                <Copy size={14} />
              </button>
              {settings?.enablePinning !== false && (
                <button
                  type="button"
                  className={`icon-btn ${isPinned ? 'active' : ''}`}
                  title={isPinned ? '取消置顶' : '置顶'}
                  onClick={() => void handleTogglePin()}
                >
                  <Pin size={14} />
                </button>
              )}
              {settings?.showFavorites !== false && (
                <button
                  type="button"
                  className={`icon-btn ${isFavorited ? 'active' : ''}`}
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
                  title="公开分享"
                  onClick={() => onOpenShare(activeNote)}
                >
                  <Share2 size={14} />
                </button>
              )}
              {settings?.showArchive !== false && (
                <button
                  type="button"
                  className="icon-btn"
                  title={isArchived ? '移出归档' : '移入归档'}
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
            </div>
          )}
        </div>

        <div className="split-detail-body">
          {editing ? (
            <Composer
              mode="edit"
              initialContent={activeNote.content}
              existingFiles={activeNote.files || []}
              tags={tags}
              settings={settings}
              onCancel={() => setEditing(false)}
              onNotify={onNotify}
              onSubmit={async ({ content, newFiles, filesToDelete, updateTimestamp }) => {
                const res = await api.updateNote(activeNote.id, {
                  content,
                  newFiles,
                  filesToDelete,
                  updateTimestamp,
                });
                if (res.noteDeleted) {
                  onNoteDeleted(activeNote.id);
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
              <MarkdownBody
                content={activeNote.content}
                onTagClick={onTagClick}
                onToggleTask={(idx) => void handleToggleTask(idx)}
                onImageClick={onImageClick}
                onCopySuccess={() => onNotify('代码已复制')}
              />

              {activeNote.files && activeNote.files.length > 0 && (
                <div className="memo-attachments" style={{ marginTop: 18 }}>
                  {activeNote.files.map((file) => (
                    <div key={file.id} className="attachment-pill">
                      <Paperclip size={13} />
                      <span>{file.name}</span>
                      <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {formatBytes(file.size)}
                      </span>
                      <div className="attachment-pill-actions">
                        <a
                          href={`/api/files/${activeNote.id}/${file.id}?preview=true`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="预览"
                        >
                          <ExternalLink size={13} />
                        </a>
                        <a href={`/api/files/${activeNote.id}/${file.id}`} title="下载">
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
        </div>
      </article>
    </div>
  );
};
