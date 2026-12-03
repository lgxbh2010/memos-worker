import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  Layers,
  Link2,
  MoreHorizontal,
  PanelLeft,
  Paperclip,
  Pencil,
  PenSquare,
  Pin,
  Search,
  Share2,
  Star,
  Trash2,
} from 'lucide-react';
import type { Note, TagInfo, UserSettings } from '../types/memo';
import { api } from '../lib/api';
import { toggleTaskAtIndex } from '../lib/markdown';
import { formatBytes, formatFullTime } from '../lib/time';
import { MarkdownBody } from './MarkdownBody';
import { PaperEditor } from './PaperEditor';

interface NoteCanvasPaneProps {
  note: Note | null;
  creatingNew: boolean;
  editing: boolean;
  onSetEditing: (v: boolean) => void;
  onCancelCreate: () => void;
  onStartNew: () => void;
  desktopCollapsed: boolean;
  onToggleDesktopNav: () => void;
  onMobileBack: () => void;
  mobileHidden: boolean;
  tags: TagInfo[];
  settings: UserSettings | null;
  mergeMode: boolean;
  onToggleMergeMode: () => void;
  onOpenCommandPalette: () => void;
  onTagClick: (tag: string) => void;
  onImageClick: (src: string, all: string[]) => void;
  onNoteCreated: (note: Note) => void;
  onNoteUpdated: (note: Note) => void;
  onNoteDeleted: (id: number) => void;
  onOpenShare: (note: Note) => void;
  onNotify: (msg: string, kind?: 'info' | 'error') => void;
}

export const NoteCanvasPane: React.FC<NoteCanvasPaneProps> = ({
  note,
  creatingNew,
  editing,
  onSetEditing,
  onCancelCreate,
  onStartNew,
  desktopCollapsed,
  onToggleDesktopNav,
  onMobileBack,
  mobileHidden,
  tags,
  settings,
  mergeMode,
  onToggleMergeMode,
  onOpenCommandPalette,
  onTagClick,
  onImageClick,
  onNoteCreated,
  onNoteUpdated,
  onNoteDeleted,
  onOpenShare,
  onNotify,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const menuWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMenuOpen(false);
    setConfirmDelete(false);
  }, [note?.id, creatingNew]);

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

  const isPinned = Boolean(note?.is_pinned);
  const isFavorited = Boolean(note?.is_favorited);
  const isArchived = Boolean(note?.is_archived);

  const handleTogglePin = async () => {
    if (!note) return;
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
    if (!note) return;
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
    if (!note) return;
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
    if (!note) return;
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
    if (!note) return;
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
    if (!note) return;
    try {
      await navigator.clipboard.writeText(note.content);
      onNotify('已复制 Markdown 原文');
    } catch {
      onNotify('复制失败', 'error');
    }
  };

  const handleShareAttachment = async (fileId: string) => {
    if (!note) return;
    try {
      const res = await api.shareFile(note.id, fileId);
      await navigator.clipboard.writeText(res.url);
      onNotify('文件公开链接已复制');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '生成失败', 'error');
    }
  };

  return (
    <main
      className={`studio-canvas-pane ${mobileHidden ? 'mobile-hidden' : ''}`}
      aria-label="正文纸面"
    >
      <header className="canvas-topbar">
        <div className="canvas-topbar-left">
          <button
            type="button"
            className="icon-btn mobile-only"
            onClick={onMobileBack}
            aria-label="返回列表"
            title="返回列表"
          >
            <ArrowLeft size={17} />
          </button>

          <button
            type="button"
            className="icon-btn"
            style={{ display: 'inline-flex' }}
            onClick={onToggleDesktopNav}
            title={desktopCollapsed ? '展开书房目录' : '收起目录进入专注'}
            aria-label="切换目录栏"
          >
            <PanelLeft size={16} />
          </button>

          <span className="canvas-meta-line">
            {creatingNew
              ? '正在撰写新随记'
              : note
              ? `${formatFullTime(note.updated_at)} · ${note.content.trim().length} 字`
              : 'Memos'}
          </span>
        </div>

        <div className="canvas-topbar-right" ref={menuWrapRef}>
          <button
            type="button"
            className="icon-btn"
            title="全局搜索 (⌘K)"
            onClick={onOpenCommandPalette}
          >
            <Search size={15} />
          </button>

          {!creatingNew && note && !editing && (
            <>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ height: 28, padding: '0 9px', fontSize: 12.5 }}
                onClick={() => onSetEditing(true)}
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
                  title={isFavorited ? '取消收藏' : '收藏'}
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
                  <button
                    type="button"
                    className="memo-menu-item"
                    onClick={() => {
                      setMenuOpen(false);
                      onToggleMergeMode();
                    }}
                  >
                    <Layers size={14} />
                    <span>{mergeMode ? '退出多选合并' : '合并多条笔记'}</span>
                  </button>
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
        </div>
      </header>

      <div className="canvas-scroll">
        <div className="canvas-paper">
          {creatingNew ? (
            <PaperEditor
              mode="create"
              tags={tags}
              settings={settings}
              onCancel={note ? onCancelCreate : undefined}
              onNotify={onNotify}
              onSubmit={async ({ content, newFiles }) => {
                const created = await api.createNote(content, newFiles);
                onNoteCreated(created);
                onNotify('笔记已保存');
              }}
            />
          ) : !note ? (
            <div className="empty-state" style={{ marginTop: 64 }}>
              <p style={{ marginBottom: 14 }}>从左侧选择一篇笔记阅读，或铺开一张新纸写下今天。</p>
              <button type="button" className="btn btn-seal" onClick={onStartNew}>
                <PenSquare size={14} />
                <span>写新笔记</span>
              </button>
            </div>
          ) : editing ? (
            <PaperEditor
              key={`edit-${note.id}`}
              mode="edit"
              initialContent={note.content}
              existingFiles={note.files || []}
              tags={tags}
              settings={settings}
              onCancel={() => onSetEditing(false)}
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
                onSetEditing(false);
              }}
            />
          ) : (
            <article>
              <div className="canvas-kicker">
                <span>记录于 {formatFullTime(note.created_at)}</span>
                {note.updated_at !== note.created_at && (
                  <span>· 更新于 {formatFullTime(note.updated_at)}</span>
                )}
                {isPinned && (
                  <span className="kicker-pill pin">
                    <Pin size={10} /> 置顶
                  </span>
                )}
                {isFavorited && (
                  <span className="kicker-pill fav">
                    <Star size={10} /> 收藏
                  </span>
                )}
              </div>

              <div onDoubleClick={() => onSetEditing(true)}>
                <MarkdownBody
                  content={note.content}
                  onTagClick={onTagClick}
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
                      <span className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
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
          )}
        </div>
      </div>
    </main>
  );
};
