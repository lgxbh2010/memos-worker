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
  Lock,
  Maximize2,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Pin,
  Quote,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Unlock,
} from 'lucide-react';
import type { Note, UserSettings } from '../types/memo';
import { api } from '../lib/api';
import { decryptVaultNote } from '../lib/cryptoVault';
import { splitHighlightSegments, toggleTaskAtIndex } from '../lib/markdown';
import {
  classifyNote,
  KIND_LABELS,
  maskVaultFieldValue,
  parsePlaintextVaultFields,
  type FileCategory,
  type VaultField,
} from '../lib/noteClassifier';
import { formatBytes, formatCardTime } from '../lib/time';
import { MarkdownBody } from './MarkdownBody';

const VAULT_AUTO_LOCK_SECONDS = 60;

interface JournalCardProps {
  note: Note;
  settings: UserSettings | null;
  highlightQuery?: string | null;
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

function renderKindIcon(kind: ReturnType<typeof classifyNote>['kind'], isEncrypted?: boolean) {
  if (isEncrypted) return <Lock size={11.5} />;
  switch (kind) {
    case 'bookmark':
      return <Bookmark size={11.5} />;
    case 'vault':
      return <KeyRound size={11.5} />;
    case 'file':
      return <FileArchive size={11.5} />;
    case 'article':
      return <BookOpen size={11.5} />;
    case 'quote':
      return <Quote size={11.5} />;
    default:
      return <Sparkles size={11.5} />;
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

function splitTitleAndTags(raw: string): { cleanText: string; tags: string[] } {
  const tags: string[] = [];
  const tagRe = /(?:^|\s)#([\p{L}\p{N}_-]+)/gu;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(raw)) !== null) {
    const t = m[1];
    if (t && !tags.includes(t)) tags.push(t);
  }
  const cleanText = raw
    .replace(/(?:^|\s)#[\p{L}\p{N}_-]+/gu, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
  return { cleanText, tags };
}

function splitNoteHeadingAndBody(raw: string): {
  title: string | null;
  body: string;
  tags: string[];
} {
  const lines = raw.split(/\r?\n/);
  const tags: string[] = [];
  const cleanLines: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^#[\p{L}\p{N}_-]+(?:\s+#[\p{L}\p{N}_-]+)*$/u.test(trimmed)) {
      const m = trimmed.matchAll(/#([\p{L}\p{N}_-]+)/gu);
      for (const hit of m) {
        if (!tags.includes(hit[1])) tags.push(hit[1]);
      }
      continue;
    }
    cleanLines.push(line);
  }

  // Strip leading inline #tag on the very first non-empty line
  let firstIdx = cleanLines.findIndex((l) => l.trim().length > 0);
  if (firstIdx !== -1) {
    const firstRaw = cleanLines[firstIdx];
    const leadMatch = firstRaw.match(/^((?:#[\p{L}\p{N}_-]+\s+)+)(.+)$/u);
    if (leadMatch) {
      for (const hit of leadMatch[1].matchAll(/#([\p{L}\p{N}_-]+)/gu)) {
        if (!tags.includes(hit[1])) tags.push(hit[1]);
      }
      cleanLines[firstIdx] = leadMatch[2].trim();
    }
  }

  // Detect short plain-text first-line heading when followed by >= 1 body lines
  firstIdx = cleanLines.findIndex((l) => l.trim().length > 0);
  if (firstIdx !== -1) {
    const firstTrim = cleanLines[firstIdx].trim();
    const restText = cleanLines.slice(firstIdx + 1).join('\n').trim();
    const isPlainHeading =
      restText.length > 0 &&
      firstTrim.length >= 2 &&
      firstTrim.length <= 36 &&
      !/^#{1,6}\s/.test(firstTrim) &&
      !/^[-*+]\s/.test(firstTrim) &&
      !/^\d+[.、]\s/.test(firstTrim) &&
      !/^!\[/.test(firstTrim) &&
      !/^```/.test(firstTrim) &&
      !/https?:\/\//i.test(firstTrim) &&
      !/[。！？；]$/.test(firstTrim);

    if (isPlainHeading) {
      return {
        title: firstTrim,
        body: restText,
        tags,
      };
    }
  }

  return {
    title: null,
    body: cleanLines.join('\n').trim(),
    tags,
  };
}

function HighlightText({ text, query }: { text: string; query?: string | null }) {
  const segs = splitHighlightSegments(text, query);
  if (segs.length === 1 && !segs[0].hit) return <>{text}</>;
  return (
    <>
      {segs.map((s, i) =>
        s.hit ? (
          <mark key={i} className="search-hit">
            {s.text}
          </mark>
        ) : (
          <React.Fragment key={i}>{s.text}</React.Fragment>
        )
      )}
    </>
  );
}

export const JournalCard: React.FC<JournalCardProps> = ({
  note,
  settings,
  highlightQuery,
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

  const [vaultPwd, setVaultPwd] = useState('');
  const [decryptedText, setDecryptedText] = useState<string | null>(null);
  const [remainSec, setRemainSec] = useState(0);
  const [unlocking, setUnlocking] = useState(false);

  const bodyRef = useRef<HTMLDivElement>(null);
  const menuWrapRef = useRef<HTMLDivElement>(null);

  const classified = useMemo(() => classifyNote(note), [note]);
  const unlockedParsed = useMemo(
    () => (decryptedText ? parsePlaintextVaultFields(decryptedText) : null),
    [decryptedText]
  );

  const isPinned = Boolean(note.is_pinned);
  const isFavorited = Boolean(note.is_favorited);
  const isArchived = Boolean(note.is_archived);

  useEffect(() => {
    setFaviconFailed(false);
    setRevealedFields({});
    setDecryptedText(null);
    setVaultPwd('');
    setRemainSec(0);
  }, [note.id, note.content, classified.host]);

  // 端到端加密卡片：解锁后 60 秒或切换标签页隐藏时自动清除内存明文重新上锁
  useEffect(() => {
    if (decryptedText === null) return;
    setRemainSec(VAULT_AUTO_LOCK_SECONDS);
    const interval = window.setInterval(() => {
      setRemainSec((prev) => {
        if (prev <= 1) {
          setDecryptedText(null);
          setRevealedFields({});
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        setDecryptedText(null);
        setRevealedFields({});
        setRemainSec(0);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [decryptedText]);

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
    if (classified.isEncrypted) return;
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

  const handleUnlockCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultPwd) return;
    setUnlocking(true);
    try {
      const plain = await decryptVaultNote(note.content, vaultPwd);
      setDecryptedText(plain);
      setVaultPwd('');
      onNotify('已本地解锁（60 秒后自动重新上锁）');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '解锁口令错误', 'error');
    } finally {
      setUnlocking(false);
    }
  };

  const handleSurfaceClick = (e: React.MouseEvent<HTMLElement>) => {
    if (mergeMode) {
      onToggleMergeSelect(note.id);
      return;
    }
    const sel = window.getSelection()?.toString();
    if (sel && sel.length > 0) return;

    const target = e.target as HTMLElement;
    if (
      target.closest(
        'a, button, input, textarea, label, .cred-list, .file-showcase-list, .memo-attachments, .vault-inline-box, .journal-card-actions, .md-code-head'
      )
    ) {
      return;
    }
    onOpenReader(note, false);
  };

  const renderCredRows = (fields: VaultField[]) => (
    <div className="cred-list" onClick={(e) => e.stopPropagation()}>
      {fields.map((field, idx) => {
        const isOpen = Boolean(revealedFields[idx]);
        const displayVal = field.isSecret && !isOpen ? maskVaultFieldValue(field) : field.value;
        return (
          <div key={`${field.label}-${idx}`} className="cred-row">
            <div className="cred-left">
              <span className="cred-label">
                <HighlightText text={field.label} query={highlightQuery} />
              </span>
              <span className={`cred-val ${isOpen ? 'revealed' : ''}`}>
                {field.isSecret && !isOpen ? (
                  displayVal
                ) : (
                  <HighlightText text={displayVal} query={highlightQuery} />
                )}
              </span>
            </div>
            <div className="cred-ops">
              {field.isSecret && (
                <button
                  type="button"
                  className="icon-btn"
                  title={isOpen ? '隐藏内容' : '显示明文'}
                  onClick={() =>
                    setRevealedFields((prev) => ({ ...prev, [idx]: !prev[idx] }))
                  }
                >
                  {isOpen ? <EyeOff size={13.5} /> : <Eye size={13.5} />}
                </button>
              )}
              <button
                type="button"
                className="icon-btn"
                title={`复制 ${field.label}`}
                onClick={() => void handleCopyText(field.value, field.label)}
              >
                <Copy size={13.5} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <article
      className={`journal-card card-kind-${classified.kind} ${
        classified.isEncrypted ? 'card-encrypted' : ''
      } ${mergeSelected ? 'merge-selected' : ''}`}
      onClick={handleSurfaceClick}
    >
      <header className="journal-card-head">
        <div className="journal-card-badges">
          <span className={`kind-badge ${classified.kind} ${classified.isEncrypted ? 'encrypted' : ''}`}>
            {renderKindIcon(classified.kind, classified.isEncrypted)}
            <span>{classified.isEncrypted ? '保险箱' : KIND_LABELS[classified.kind]}</span>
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
              title="沉浸大窗阅读"
              onClick={() => onOpenReader(note, false)}
            >
              <Maximize2 size={13.5} />
            </button>
            {!classified.isEncrypted && (
              <button
                type="button"
                className="icon-btn"
                title="编辑"
                onClick={() => onOpenReader(note, true)}
              >
                <Pencil size={13.5} />
              </button>
            )}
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
                {!classified.isEncrypted && (
                  <button
                    type="button"
                    className="memo-menu-item"
                    onClick={() => {
                      setMenuOpen(false);
                      void handleCopyText(note.content, ' Markdown 原文');
                    }}
                  >
                    <Copy size={14} />
                    <span>复制 Markdown 原文</span>
                  </button>
                )}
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

      {/* 0. Encrypted E2EE Vault Card */}
      {classified.isEncrypted ? (
        <div className="vault-inline-box" onClick={(e) => e.stopPropagation()}>
          <div className="vault-card-header">
            <h3 className="vault-title">
              <HighlightText text={classified.title} query={highlightQuery} />
            </h3>
            {classified.encryptedTags && classified.encryptedTags.length > 0 && (
              <div className="vault-tag-row">
                {classified.encryptedTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    className="memo-tag-pill"
                    onClick={() => onTagClick(tag)}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}
          </div>

          {decryptedText === null ? (
            <form className="vault-locked-slot" onSubmit={handleUnlockCard}>
              <div className="vault-locked-status">
                <ShieldCheck size={14} />
                <span>AES-256-GCM 本地加密保护中</span>
              </div>
              <div className="vault-unlock-inline">
                <input
                  type="password"
                  className="input vault-pwd-mini"
                  value={vaultPwd}
                  onChange={(e) => setVaultPwd(e.target.value)}
                  placeholder="输入独立口令解锁…"
                />
                <button
                  type="submit"
                  className="btn btn-primary vault-unlock-btn"
                  disabled={unlocking || !vaultPwd}
                >
                  <Unlock size={13} />
                  <span>{unlocking ? '解密…' : '解锁'}</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="vault-unlocked-area">
              <div className="vault-timer-bar tabular">
                <span>已解密 · {remainSec}s 后自动上锁</span>
                <div style={{ display: 'inline-flex', gap: 8 }}>
                  <button
                    type="button"
                    className="vault-timer-action"
                    onClick={() => onOpenReader(note, false)}
                  >
                    大窗管理
                  </button>
                  <button
                    type="button"
                    className="vault-timer-action"
                    onClick={() => {
                      setDecryptedText(null);
                      setRevealedFields({});
                    }}
                  >
                    立即上锁
                  </button>
                </div>
              </div>
              {unlockedParsed && unlockedParsed.fields.length > 0 ? (
                <>
                  {renderCredRows(unlockedParsed.fields)}
                  {unlockedParsed.extraLines.length > 0 && (
                    <div style={{ fontSize: 13.5, color: 'var(--ink-secondary)', lineHeight: 1.65 }}>
                      {unlockedParsed.extraLines.join(' · ')}
                    </div>
                  )}
                </>
              ) : (
                <MarkdownBody
                  content={decryptedText}
                  highlightQuery={highlightQuery}
                  onCopySuccess={() => onNotify('已复制')}
                />
              )}
            </div>
          )}
        </div>
      ) : classified.kind === 'bookmark' && classified.url ? (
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
              <span className="bookmark-host">
                <HighlightText text={classified.host || ''} query={highlightQuery} />
              </span>
              <span className="bookmark-path">
                <HighlightText text={classified.path || classified.url} query={highlightQuery} />
              </span>
            </span>
            <ArrowUpRight size={16} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
          </a>

          {classified.description && (
            <p className="bookmark-desc">
              <HighlightText text={classified.description} query={highlightQuery} />
            </p>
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
          <h3 className="vault-title">
            <HighlightText text={classified.title} query={highlightQuery} />
          </h3>
          {renderCredRows(classified.fields)}
          {classified.extraLines.length > 0 && (
            <div style={{ fontSize: 13.5, color: 'var(--ink-secondary)', lineHeight: 1.65 }}>
              <HighlightText text={classified.extraLines.join(' · ')} query={highlightQuery} />
            </div>
          )}
        </div>
      ) : classified.kind === 'file' ? (
        (() => {
          const fileMeta = splitTitleAndTags(note.content.trim());
          return (
            <div
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
              onDoubleClick={() => {
                if (!mergeMode) onOpenReader(note, true);
              }}
            >
              {fileMeta.cleanText && (
                <h3 className="file-card-title">
                  <HighlightText text={fileMeta.cleanText} query={highlightQuery} />
                </h3>
              )}
              <div className="file-showcase-list" onClick={(e) => e.stopPropagation()}>
                {classified.files.map(({ file, ext, category }) => (
                  <div key={file.id} className="file-showcase">
                    <div className={`file-icon-box ${category}`}>
                      {renderFileCategoryIcon(category)}
                      <span className="file-ext-tag">{ext.slice(0, 4)}</span>
                    </div>
                    <div className="file-meta-col">
                      <span className="file-name-main" title={file.name}>
                        <HighlightText text={file.name} query={highlightQuery} />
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
              {fileMeta.tags.length > 0 && (
                <div className="card-tag-footer" onClick={(e) => e.stopPropagation()}>
                  {fileMeta.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className="memo-tag-pill"
                      onClick={() => onTagClick(tag.toLowerCase())}
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })()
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
            <h3 className="article-headline">
              <HighlightText text={classified.title} query={highlightQuery} />
            </h3>
            {classified.url && classified.host && (
              <a
                href={classified.url}
                target="_blank"
                rel="noopener noreferrer"
                className="article-source-chip"
                onClick={(e) => e.stopPropagation()}
              >
                <Link2 size={12} />
                <span>{classified.host}</span>
                <ArrowUpRight size={12} />
              </a>
            )}
          </div>
          {classified.excerpt && (
            <p className="article-excerpt">
              <HighlightText text={classified.excerpt} query={highlightQuery} />
            </p>
          )}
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
            highlightQuery={highlightQuery}
            onTagClick={onTagClick}
            onToggleTask={(idx) => void handleToggleTask(idx)}
            onImageClick={onImageClick}
            onCopySuccess={() => onNotify('代码已复制')}
          />
        </div>
      ) : (
        (() => {
          const noteLayout = splitNoteHeadingAndBody(note.content);
          return (
            <div
              ref={bodyRef}
              className={`journal-card-body ${isOverflowing ? 'clamped' : ''}`}
              onDoubleClick={() => {
                if (!mergeMode) onOpenReader(note, true);
              }}
            >
              {noteLayout.title && (
                <h3 className="note-auto-title">
                  <HighlightText text={noteLayout.title} query={highlightQuery} />
                </h3>
              )}
              <MarkdownBody
                content={noteLayout.body || note.content}
                highlightQuery={highlightQuery}
                onTagClick={onTagClick}
                onToggleTask={(idx) => void handleToggleTask(idx)}
                onImageClick={onImageClick}
                onCopySuccess={() => onNotify('代码已复制')}
              />
              {noteLayout.tags.length > 0 && (
                <div className="card-tag-footer" onClick={(e) => e.stopPropagation()}>
                  {noteLayout.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className="memo-tag-pill"
                      onClick={() => onTagClick(tag.toLowerCase())}
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
              )}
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
          );
        })()
      )}

      {/* Attachments footer for non-'file' mixed notes */}
      {classified.kind !== 'file' && note.files && note.files.length > 0 && (
        <div className="memo-attachments" onClick={(e) => e.stopPropagation()}>
          {note.files.map((file) => (
            <div key={file.id} className="attachment-pill">
              <Paperclip size={13} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                <HighlightText text={file.name} query={highlightQuery} />
              </span>
              <span className="tabular" style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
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
