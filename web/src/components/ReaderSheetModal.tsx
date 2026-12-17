import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileDown,
  FileText,
  Image as ImageIcon,
  Link2,
  ListTree,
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
import {
  copyRichHtmlFromElement,
  downloadSingleMarkdown,
  exportNoteAsLongImage,
  type TocHeading,
} from '../lib/exportUtils';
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
  const [tocOpen, setTocOpen] = useState(true);
  const [headings, setHeadings] = useState<TocHeading[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const menuWrapRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const mdWrapRef = useRef<HTMLDivElement>(null);

  const findTocElements = (mdRoot: Element): HTMLElement[] => {
    const std = Array.from(mdRoot.querySelectorAll('h1, h2, h3, h4')) as HTMLElement[];
    if (std.length >= 2) return std;

    // 兼容微信公众号/头条等加粗小标题（支持 <p><strong>...</strong></p> 及 marked breaks:true 同段 <br> 分隔）
    return (Array.from(mdRoot.querySelectorAll('p strong')) as HTMLElement[]).filter((el) => {
      const txt = (el.textContent || '').trim();
      if (txt.length < 3 || txt.length > 42) return false;
      if (!/^([一二三四五六七八九十]+|\d+)[、.．]/.test(txt)) return false;
      const prev = el.previousSibling;
      const next = el.nextSibling;
      const atLineStart = !prev || prev.nodeName === 'BR' || (prev.nodeType === Node.TEXT_NODE && !(prev.nodeValue || '').trim() && (!prev.previousSibling || prev.previousSibling.nodeName === 'BR'));
      const atLineEnd = !next || next.nodeName === 'BR' || (next.nodeType === Node.TEXT_NODE && !(next.nodeValue || '').trim() && (!next.nextSibling || next.nextSibling.nodeName === 'BR'));
      return atLineStart && atLineEnd;
    });
  };

  useEffect(() => {
    if (!note || editing) {
      setHeadings([]);
      return;
    }
    const timer = window.setTimeout(() => {
      const mdRoot = mdWrapRef.current?.querySelector('.md-content');
      if (!mdRoot) return;
      const els = findTocElements(mdRoot);
      setHeadings(
        els.map((el, i) => {
          const txt = (el.textContent || '').trim();
          const tag = el.tagName;
          let level = 2;
          if (/^H[1-4]$/.test(tag)) {
            level = Number(tag.slice(1)) || 2;
          } else {
            level = /^[一二三四五六七八九十]+[、.．]/.test(txt) ? 1 : 2;
          }
          return { index: i, level, text: txt };
        })
      );
    }, 30);
    return () => window.clearTimeout(timer);
  }, [note?.id, note?.content, editing]);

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

  const handleCopyRichHtml = async () => {
    setMenuOpen(false);
    const mdRoot = mdWrapRef.current?.querySelector('.md-content') as HTMLElement | null;
    if (!mdRoot) {
      await handleCopyMarkdown();
      return;
    }
    try {
      const mode = await copyRichHtmlFromElement(mdRoot, note.content);
      onNotify(
        mode === 'rich'
          ? '已带排版复制（可直接粘贴至公众号/飞书/知乎）'
          : '已复制纯文本（当前浏览器不支持富文本剪贴板）'
      );
    } catch {
      onNotify('带排版复制失败', 'error');
    }
  };

  const handleExportMarkdown = () => {
    setMenuOpen(false);
    downloadSingleMarkdown(note);
    onNotify('已导出 Markdown 文件');
  };

  const handleExportLongImage = () => {
    setMenuOpen(false);
    try {
      exportNoteAsLongImage(note);
      onNotify('正在生成高清长图…');
    } catch {
      onNotify('生成长图失败', 'error');
    }
  };

  const handleJumpToHeading = (headingIndex: number) => {
    const scrollEl = scrollContainerRef.current;
    const mdRoot = mdWrapRef.current?.querySelector('.md-content');
    if (!scrollEl || !mdRoot) return;
    const targets = findTocElements(mdRoot);
    const target = targets[headingIndex];
    if (!target) return;
    const topOffset =
      target.getBoundingClientRect().top -
      scrollEl.getBoundingClientRect().top +
      scrollEl.scrollTop -
      20;
    scrollEl.scrollTo({ top: Math.max(0, topOffset), behavior: 'smooth' });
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
                  title="带排版复制（可直接粘到公众号/知乎）"
                  onClick={() => void handleCopyRichHtml()}
                >
                  <FileText size={14.5} />
                </button>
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
                      onClick={() => void handleCopyRichHtml()}
                    >
                      <FileText size={14} />
                      <span>带排版复制（公众号）</span>
                    </button>
                    <button
                      type="button"
                      className="memo-menu-item"
                      onClick={handleExportMarkdown}
                    >
                      <FileDown size={14} />
                      <span>导出 Markdown (.md)</span>
                    </button>
                    <button
                      type="button"
                      className="memo-menu-item"
                      onClick={handleExportLongImage}
                    >
                      <ImageIcon size={14} />
                      <span>导出高清长图 (.png)</span>
                    </button>
                    <div className="memo-menu-sep" />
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

        <div className="reader-sheet-scroll" ref={scrollContainerRef}>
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
              {headings.length >= 2 && (
                <nav className="reader-toc" aria-label="文章目录">
                  <button
                    type="button"
                    className="reader-toc-toggle"
                    onClick={() => setTocOpen((v) => !v)}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <ListTree size={14} />
                      <span>目录大纲（{headings.length} 节）</span>
                    </span>
                    <span>{tocOpen ? '收起' : '展开'}</span>
                  </button>
                  {tocOpen && (
                    <div className="reader-toc-list">
                      {headings.map((h) => (
                        <button
                          key={h.index}
                          type="button"
                          className={`reader-toc-item level-${h.level}`}
                          onClick={() => handleJumpToHeading(h.index)}
                        >
                          {h.text}
                        </button>
                      ))}
                    </div>
                  )}
                </nav>
              )}

              <div ref={mdWrapRef} onDoubleClick={() => setEditing(true)}>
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
