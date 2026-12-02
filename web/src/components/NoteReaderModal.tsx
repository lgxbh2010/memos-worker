import React, { useEffect, useState } from 'react';
import {
  Copy,
  Download,
  ExternalLink,
  Link2,
  Paperclip,
  Pencil,
  Pin,
  Share2,
  Star,
  X,
} from 'lucide-react';
import type { Note, TagInfo, UserSettings } from '../types/memo';
import { api } from '../lib/api';
import { toggleTaskAtIndex } from '../lib/markdown';
import { formatBytes, formatCardTime, formatFullTime } from '../lib/time';
import { Composer } from './Composer';
import { MarkdownBody } from './MarkdownBody';

interface NoteReaderModalProps {
  note: Note | null;
  tags: TagInfo[];
  settings: UserSettings | null;
  onClose: () => void;
  onTagClick: (tag: string) => void;
  onImageClick: (src: string, all: string[]) => void;
  onNoteUpdated: (note: Note) => void;
  onNoteDeleted: (id: number) => void;
  onOpenShare: (note: Note) => void;
  onNotify: (msg: string, kind?: 'info' | 'error') => void;
}

export const NoteReaderModal: React.FC<NoteReaderModalProps> = ({
  note,
  tags,
  settings,
  onClose,
  onTagClick,
  onImageClick,
  onNoteUpdated,
  onNoteDeleted,
  onOpenShare,
  onNotify,
}) => {
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    setEditing(false);
  }, [note?.id]);

  useEffect(() => {
    if (!note) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !editing) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [note, editing, onClose]);

  if (!note) return null;

  const isPinned = Boolean(note.is_pinned);
  const isFavorited = Boolean(note.is_favorited);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(note.content);
      onNotify('已复制 Markdown 原文');
    } catch {
      onNotify('复制失败', 'error');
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
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="专注阅读">
      <div className="reader-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="memo-meta">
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

          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            {!editing && (
              <>
                <button
                  type="button"
                  className="icon-btn"
                  title="编辑"
                  onClick={() => setEditing(true)}
                >
                  <Pencil size={14.5} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title="复制原文"
                  onClick={() => void handleCopy()}
                >
                  <Copy size={14.5} />
                </button>
                {settings?.enableSharing !== false && (
                  <button
                    type="button"
                    className="icon-btn"
                    title="公开分享"
                    onClick={() => onOpenShare(note)}
                  >
                    <Share2 size={14.5} />
                  </button>
                )}
              </>
            )}
            <button type="button" className="icon-btn" title="关闭 (Esc)" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="reader-modal-body">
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
                  onClose();
                } else {
                  onNoteUpdated(res);
                  onNotify('已保存修改');
                  setEditing(false);
                }
              }}
            />
          ) : (
            <>
              <MarkdownBody
                content={note.content}
                onTagClick={(tag) => {
                  onTagClick(tag);
                  onClose();
                }}
                onToggleTask={(idx) => void handleToggleTask(idx)}
                onImageClick={onImageClick}
                onCopySuccess={() => onNotify('代码已复制')}
              />

              {note.files && note.files.length > 0 && (
                <div className="memo-attachments" style={{ marginTop: 18 }}>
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
        </div>
      </div>
    </div>
  );
};
