import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileArchive,
  FileCode2,
  FileText,
  Film,
  KeyRound,
  Link2,
  Maximize2,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Pin,
  Quote,
  Share2,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import type { Note, UserSettings } from '../types/memo';
import { api } from '../lib/api';
import { toggleTaskAtIndex } from '../lib/markdown';
import { classifyNote, KIND_LABELS, type FileCategory, type VaultField } from '../lib/noteClassifier';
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

function renderKindIcon(kind: ReturnType<typeof classifyNote>['kind']) {
  switch (kind) {
    case 'bookmark':
      return <Bookmark size={11} />;
    case 'vault':
      return <KeyRound size={11} />;
    case 'file':
      return <FileArchive size={11} />;
    case 'article':
      return <BookOpen size={11} />;
    case 'quote':
      return <Quote size={11} />;
    default:
      return <Sparkles size={11} />;
  }
}

function renderFileCategoryIcon(category: FileCategory) {
  switch (category) {
    case 'archive':
      return <FileArchive size={18} />;
    case 'script':
      return <FileCode2 size={18} />;
    case 'media':
      return <Film size={18} />;
    default:
      return <FileText size={18} />;
  }
}

function maskSecretValue(field: VaultField): string {
  if (field.isLongToken && field.value.length > 16) {
    return `${field.value.slice(0, 8)}••••••••${field.value.slice(-6)}`;
  }
  return '••••••••••••';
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
  const [revealedFields, setRevealedFields] = useState<Record<number, boolean>>({});
  const [faviconFailed, setFaviconFailed] = useState(false);

  const bodyRef = useRef<HTMLDivElement>(null);
  const menuWrapRef = useRef<HTMLDivElement>(null);

  const classified = useMemo(() => classifyNote(note), [note]);

  const isPinned = Boolean(note.is_pinned);
  const isFavorited = Boolean(note.is_favorited);
  const isArchived = Boolean(note.is_archived);

  useEffect(() => {
    setFaviconFailed(false);
    setRevealedFields({});
  }, [note.id, classified.host]);

  useEffect(() => {
    if (classified.kind !== 'note') {
      setIsOverflowing(false);
      return;
    }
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
  }, [note.content, classified.kind]);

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

  const handleCopyText = async (val: string, label: string) => {
    try {
      await navigator.clipboard.writeText(val);
      onNotify(`已复制${label}`);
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

  const renderCredRows = (fields: VaultField[]) => (
    <div className="cred-list" onClick={(e) => e.stopPropagation()}>
      {fields.map((field, idx) => {
        const isOpen = Boolean(revealedFields[idx]);
        const displayVal = field.isSecret && !isOpen ? maskSecretValue(field) : field.value;
        return (
          <div key={`${field.label}-${idx}`} className="cred-row">
            <div className="cred-left">
              <span className="cred-label">{field.label}</span>
              <span className={`cred-val ${isOpen ? 'revealed' : ''}`}>{displayVal}</span>
            </div>
            <div className="cred-ops">
              {field.isSecret && (
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 24, height: 24 }}
                  title={isOpen ? '隐藏内容' : '显示明文'}
                  onClick={() =>
                    setRevealedFields((prev) => ({ ...prev, [idx]: !prev[idx] }))
                  }
                >
                  {isOpen ? <EyeOff size={13} /> : <Eye size={13} />}
                </button>
              )}
              <button
                type="button"
                className="icon-btn"
                style={{ width: 24, height: 24 }}
                title={`复制 ${field.label}`}
                onClick={() => void handleCopyText(field.value, field.label)}
              >
                <Copy size={13} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <article
      className={`journal-card card-kind-${classified.kind} ${mergeSelected ? 'merge-selected' : ''}`}
      onClick={mergeMode ? () => onToggleMergeSelect(note.id) : undefined}
      style={mergeMode ? { cursor: 'pointer' } : undefined}
    >
      <header className="journal-card-head">
        <div className="journal-card-badges">
          <span className={`kind-badge ${classified.kind}`}>
            {renderKindIcon(classified.kind)}
            <span>{KIND_LABELS[classified.kind]}</span>
          </span>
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
              onClick={() => void handleCopyText(note.content, ' Markdown 原文')}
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
                    <span>{isPinned ? '取消置顶' : '置顶笔记'}</span>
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

      {/* Heterogeneous Content Renderer */}
      {classified.kind === 'bookmark' && classified.url ? (
        <div
          style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
          onDoubleClick={() => {
            if (!mergeMode) onOpenReader(note, true);
          }}
        >
          <a
            href={classified.url}
            target="_blank"
            rel="noopener noreferrer"
            className={`bookmark-banner tone-${classified.toneIndex}`}
            onClick={(e) => {
              if (mergeMode) e.preventDefault();
              else e.stopPropagation();
            }}
          >
            <span className="bookmark-favicon">
              {!faviconFailed && classified.host ? (
                <img
                  src={`https://favicon.im/${classified.host}?larger=true`}
                  alt=""
                  onError={() => setFaviconFailed(true)}
                />
              ) : (
                <span>{(classified.host?.[0] || 'W').toUpperCase()}</span>
              )}
            </span>
            <span className="bookmark-info">
              <span className="bookmark-host">{classified.host}</span>
              <span className="bookmark-path">{classified.path || classified.url}</span>
            </span>
            <ArrowUpRight size={16} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
          </a>

          {classified.description && (
            <p className="bookmark-desc">{classified.description}</p>
          )}
          {classified.fields.length > 0 && renderCredRows(classified.fields)}
        </div>
      ) : classified.kind === 'vault' ? (
        <div
          style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
          onDoubleClick={() => {
            if (!mergeMode) onOpenReader(note, true);
          }}
        >
          <h3 className="vault-title">{classified.title}</h3>
          {renderCredRows(classified.fields)}
          {classified.extraLines.length > 0 && (
            <div style={{ fontSize: 13.5, color: 'var(--ink-secondary)', lineHeight: 1.65 }}>
              {classified.extraLines.join(' · ')}
            </div>
          )}
        </div>
      ) : classified.kind === 'file' ? (
        <div
          style={{ display: 'flex', flexDirection: 'column', gap: 11 }}
          onDoubleClick={() => {
            if (!mergeMode) onOpenReader(note, true);
          }}
        >
          {note.content.trim() && <h3 className="file-card-title">{note.content.trim()}</h3>}
          <div className="file-showcase-list" onClick={(e) => e.stopPropagation()}>
            {classified.files.map(({ file, ext, category }) => (
              <div key={file.id} className="file-showcase">
                <div className={`file-icon-box ${category}`}>
                  {renderFileCategoryIcon(category)}
                  <span className="file-ext-tag">{ext.slice(0, 4)}</span>
                </div>
                <div className="file-meta-col">
                  <span className="file-name-main" title={file.name}>
                    {file.name}
                  </span>
                  <span className="file-size-sub tabular">{formatBytes(file.size)}</span>
                </div>
                <div className="file-ops">
                  <a
                    className="icon-btn"
                    href={`/api/files/${note.id}/${file.id}?preview=true`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="预览"
                  >
                    <ExternalLink size={14} />
                  </a>
                  <a
                    className="icon-btn"
                    href={`/api/files/${note.id}/${file.id}`}
                    title="下载文件"
                  >
                    <Download size={14} />
                  </a>
                  <button
                    type="button"
                    className="icon-btn"
                    title="复制公开分享链接"
                    onClick={() => void handleShareAttachment(file.id)}
                  >
                    <Link2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : classified.kind === 'article' ? (
        <div
          style={{ display: 'flex', flexDirection: 'column', gap: 11 }}
          onDoubleClick={() => {
            if (!mergeMode) onOpenReader(note, true);
          }}
        >
          <div className="article-cover">
            <div className="article-meta-strip tabular">
              约 {classified.readingMinutes} 分钟阅读 · {note.content.trim().length} 字
            </div>
            <h3 className="article-headline">{classified.title}</h3>
            {classified.url && classified.host && (
              <a
                href={classified.url}
                target="_blank"
                rel="noopener noreferrer"
                className="article-source-chip"
                onClick={(e) => e.stopPropagation()}
              >
                <Link2 size={11.5} />
                <span>{classified.host}</span>
                <ArrowUpRight size={11.5} />
              </a>
            )}
          </div>
          {classified.excerpt && <p className="article-excerpt">{classified.excerpt}</p>}
          <button
            type="button"
            className="article-read-btn"
            onClick={(e) => {
              e.stopPropagation();
              onOpenReader(note, false);
            }}
          >
            <span>沉浸阅读全文</span>
            <ArrowRight size={13.5} />
          </button>
        </div>
      ) : classified.kind === 'quote' ? (
        <div
          className="quote-body"
          onDoubleClick={() => {
            if (!mergeMode) onOpenReader(note, true);
          }}
        >
          <span className="quote-mark" aria-hidden="true">“</span>
          <MarkdownBody
            className="quote-md"
            content={note.content}
            onTagClick={onTagClick}
            onToggleTask={(idx) => void handleToggleTask(idx)}
            onImageClick={onImageClick}
            onCopySuccess={() => onNotify('代码已复制')}
          />
        </div>
      ) : (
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
      )}

      {/* Attachments footer for non-'file' mixed notes */}
      {classified.kind !== 'file' && note.files && note.files.length > 0 && (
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
