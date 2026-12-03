import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Check,
  Copy,
  Download,
  ExternalLink,
  Link2,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Pin,
  Share2,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { Note, TagInfo, UserSettings } from '../types/memo';
import { api } from '../lib/api';
import { toggleTaskAtIndex } from '../lib/markdown';
import { formatBytes, formatFullTime } from '../lib/time';
import { MarkdownBody } from './MarkdownBody';
import { PaperEditor } from './PaperEditor';

interface ReaderSheetModalProps {
  note: Note | null;
  initialEdit: boolean;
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

export const ReaderSheetModal: React.FC<ReaderSheetModalProps> = ({
  note,
  initialEdit,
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
  const [editing, setEditing] = useState(initialEdit);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const menuWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setEditing(initialEdit);
    setMenuOpen(false);
    setConfirmDelete(false);
  }, [note?.id, initialEdit]);

  useEffect(() => {
    if (!note) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (menuOpen) {
          setMenuOpen(false);
        } else if (editing) {
          setEditing(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [note, editing, menuOpen, onClose]);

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
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [menuOpen]);

  if (!note) return null;

  const isPinned = Boolean(note.is_pinned);
  const isFavorited = Boolean(note.is_favorited);
  const isArchived = Boolean(note.is_archived);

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
      onClose();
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
      onClose();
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
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="手账阅读纸面">
      <div className="reader-sheet" onClick={(e) => e.stopPropagation()}>
        <header className="reader-sheet-head">
          <div className="reader-sheet-meta tabular">
            <span>记录于 {formatFullTime(note.created_at)}</span>
            {note.updated_at !== note.created_at && (
              <span>· 更新于 {formatFullTime(note.updated_at)}</span>
            )}
            <span>· {note.content.trim().length} 字</span>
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

          <div className="reader-sheet-actions" ref={menuWrapRef}>
            {!editing && (
              <>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ height: 30, padding: '0 10px', fontSize: 13 }}
                  onClick={() => setEditing(true)}
                >
                  <Pencil size={13.5} />
                  <span>编辑</span>
                </button>
                {settings?.enablePinning !== false && (
                  <button
                    type="button"
                    className={`icon-btn ${isPinned ? 'active' : ''}`}
                    title={isPinned ? '取消置顶' : '置顶'}
                    onClick={() => void handleTogglePin()}
                  >
                    <Pin size={14.5} />
                  </button>
                )}
                {settings?.showFavorites !== false && (
                  <button
                    type="button"
                    className={`icon-btn ${isFavorited ? 'active' : ''}`}
                    title={isFavorited ? '移出珍藏' : '收入珍藏'}
                    onClick={() => void handleToggleFav()}
                  >
                    <Star size={14.5} />
                  </button>
                )}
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
                <button
                  type="button"
                  className="icon-btn"
                  title="复制 Markdown 原文"
                  onClick={() => void handleCopyMarkdown()}
                >
                  <Copy size={14.5} />
                </button>
                <button
                  type="button"
                  className={`icon-btn ${menuOpen ? 'active' : ''}`}
                  title="更多"
                  onClick={() => setMenuOpen((v) => !v)}
                >
                  <MoreHorizontal size={15} />
                </button>

                {menuOpen && (
                  <div className="memo-menu-popover" role="menu">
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
              </>
            )}

            <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭窗口">
              <X size={16} />
            </button>
          </div>
        </header>

        <div className="reader-sheet-scroll">
          {editing ? (
            <PaperEditor
              key={`modal-edit-${note.id}`}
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
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div onDoubleClick={() => setEditing(true)}>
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
              </div>

              {note.files && note.files.length > 0 && (
                <div className="memo-attachments">
                  {note.files.map((file) => (
                    <div key={file.id} className="attachment-pill">
                      <Paperclip size={13} />
                      <span>{file.name}</span>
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
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
