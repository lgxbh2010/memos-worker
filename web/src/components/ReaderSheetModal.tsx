import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileDown,
  FileText,
  Image as ImageIcon,
  Link2,
  ListTree,
  Lock,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Pin,
  Share2,
  Star,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import type { Note, TagInfo, UserSettings } from '../types/memo';
import { api } from '../lib/api';
import {
  decryptVaultNote,
  encryptVaultNote,
  isEncryptedVaultContent,
  parseEncryptedVaultMeta,
} from '../lib/cryptoVault';
import {
  copyRichHtmlFromElement,
  downloadSingleMarkdown,
  exportNoteAsLongImage,
  type TocHeading,
} from '../lib/exportUtils';
import { extractPreviewSnippet, toggleTaskAtIndex } from '../lib/markdown';
import { formatBytes, formatFullTime } from '../lib/time';
import { MarkdownBody } from './MarkdownBody';
import { PaperEditor } from './PaperEditor';

interface ReaderSheetModalProps {
  note: Note | null;
  initialEdit: boolean;
  highlightQuery?: string | null;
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
  highlightQuery,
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

  const [unlockInput, setUnlockInput] = useState('');
  const [unlockedPwd, setUnlockedPwd] = useState<string | null>(null);
  const [decryptedText, setDecryptedText] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);

  const [encryptPanelOpen, setEncryptPanelOpen] = useState(false);
  const [encTitleInput, setEncTitleInput] = useState('');
  const [encPwdInput, setEncPwdInput] = useState('');
  const [showEncPwd, setShowEncPwd] = useState(false);
  const [encryptingBusy, setEncryptingBusy] = useState(false);

  const menuWrapRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const mdWrapRef = useRef<HTMLDivElement>(null);

  const isEncryptedNote = Boolean(note && isEncryptedVaultContent(note.content));
  const encryptedMeta = useMemo(
    () => (note && isEncryptedNote ? parseEncryptedVaultMeta(note.content) : null),
    [note, isEncryptedNote]
  );
  const isLocked = isEncryptedNote && decryptedText === null;
  const effectiveContent = isEncryptedNote ? decryptedText || '' : note?.content || '';

  const findTocElements = (mdRoot: Element): HTMLElement[] => {
    const std = Array.from(mdRoot.querySelectorAll('h1, h2, h3, h4')) as HTMLElement[];
    if (std.length >= 2) return std;

    return (Array.from(mdRoot.querySelectorAll('p strong')) as HTMLElement[]).filter((el) => {
      const txt = (el.textContent || '').trim();
      if (txt.length < 3 || txt.length > 42) return false;
      if (!/^([一二三四五六七八九十]+|\d+)[、.．]/.test(txt)) return false;
      const prev = el.previousSibling;
      const next = el.nextSibling;
      const atLineStart =
        !prev ||
        prev.nodeName === 'BR' ||
        (prev.nodeType === Node.TEXT_NODE &&
          !(prev.nodeValue || '').trim() &&
          (!prev.previousSibling || prev.previousSibling.nodeName === 'BR'));
      const atLineEnd =
        !next ||
        next.nodeName === 'BR' ||
        (next.nodeType === Node.TEXT_NODE &&
          !(next.nodeValue || '').trim() &&
          (!next.nextSibling || next.nextSibling.nodeName === 'BR'));
      return atLineStart && atLineEnd;
    });
  };

  useEffect(() => {
    if (!note || editing || isLocked) {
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
  }, [note?.id, effectiveContent, editing, isLocked]);

  useEffect(() => {
    setEditing(isEncryptedVaultContent(note?.content || '') ? false : initialEdit);
    setMenuOpen(false);
    setConfirmDelete(false);
    setUnlockInput('');
    setUnlockedPwd(null);
    setDecryptedText(null);
    setEncryptPanelOpen(false);
    setEncPwdInput('');
    setEncTitleInput('');
  }, [note?.id, initialEdit]);

  useEffect(() => {
    if (!note) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (menuOpen) {
          setMenuOpen(false);
        } else if (encryptPanelOpen) {
          setEncryptPanelOpen(false);
        } else if (editing) {
          setEditing(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [note, editing, menuOpen, encryptPanelOpen, onClose]);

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

  const handleUnlockModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockInput) return;
    setUnlocking(true);
    try {
      const plain = await decryptVaultNote(note.content, unlockInput);
      setDecryptedText(plain);
      setUnlockedPwd(unlockInput);
      setUnlockInput('');
      if (initialEdit) setEditing(true);
      onNotify('已在本地解密');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '口令错误', 'error');
    } finally {
      setUnlocking(false);
    }
  };

  const handleConvertPlainToEncrypted = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!encPwdInput || encPwdInput.length < 4) {
      onNotify('请设置至少 4 位独立解锁口令', 'error');
      return;
    }
    setEncryptingBusy(true);
    try {
      const extractedTags = Array.from(
        note.content.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]+)/gu)
      ).map((m) => m[1]);
      const fallbackTitle = extractPreviewSnippet(note.content, 28) || '私密加密档案';
      const encryptedContent = await encryptVaultNote({
        title: encTitleInput.trim() || fallbackTitle,
        plaintext: note.content,
        password: encPwdInput,
        tags: extractedTags.length > 0 ? extractedTags : ['保险箱'],
      });
      const updated = await api.updateNote(note.id, { content: encryptedContent });
      onNoteUpdated(updated);
      setEncryptPanelOpen(false);
      setEncPwdInput('');
      setDecryptedText(null);
      setUnlockedPwd(null);
      onNotify('已转为 AES-256-GCM 端到端加密笔记');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '加密失败', 'error');
    } finally {
      setEncryptingBusy(false);
    }
  };

  const handleRemoveEncryption = async () => {
    setMenuOpen(false);
    if (!decryptedText) return;
    try {
      const updated = await api.updateNote(note.id, { content: decryptedText });
      onNoteUpdated(updated);
      setDecryptedText(null);
      setUnlockedPwd(null);
      onNotify('已解除加密并恢复为普通笔记');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '解除加密失败', 'error');
    }
  };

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
    if (isEncryptedNote) return;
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
    if (isLocked) return;
    try {
      await navigator.clipboard.writeText(effectiveContent);
      onNotify('已复制 Markdown 原文');
    } catch {
      onNotify('复制失败', 'error');
    }
  };

  const handleCopyRichHtml = async () => {
    setMenuOpen(false);
    if (isLocked) return;
    const mdRoot = mdWrapRef.current?.querySelector('.md-content') as HTMLElement | null;
    if (!mdRoot) {
      await handleCopyMarkdown();
      return;
    }
    try {
      const mode = await copyRichHtmlFromElement(mdRoot, effectiveContent);
      onNotify(
        mode === 'rich'
          ? '已带排版复制（可直接粘贴至公众号/飞书/知乎）'
          : '已复制纯文本'
      );
    } catch {
      onNotify('带排版复制失败', 'error');
    }
  };

  const handleExportMarkdown = () => {
    setMenuOpen(false);
    if (isLocked) return;
    downloadSingleMarkdown({ ...note, content: effectiveContent });
    onNotify('已导出 Markdown 文件');
  };

  const handleExportLongImage = () => {
    setMenuOpen(false);
    if (isLocked) return;
    try {
      exportNoteAsLongImage({ ...note, content: effectiveContent });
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
            {!isLocked && <span>· {effectiveContent.trim().length} 字</span>}
            {isEncryptedNote && (
              <span className="kicker-pill" style={{ color: 'var(--accent)' }}>
                <Lock size={11} /> 端到端加密
              </span>
            )}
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
                {!isLocked && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ height: 30, padding: '0 10px', fontSize: 13 }}
                    onClick={() => setEditing(true)}
                  >
                    <Pencil size={13.5} />
                    <span>编辑</span>
                  </button>
                )}

                {isEncryptedNote && !isLocked && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ height: 30, padding: '0 10px', fontSize: 13 }}
                    onClick={() => {
                      setDecryptedText(null);
                      setUnlockedPwd(null);
                    }}
                    title="清除内存明文并重新上锁"
                  >
                    <Lock size={13.5} />
                    <span>上锁</span>
                  </button>
                )}

                {!isEncryptedNote && (
                  <button
                    type="button"
                    className={`icon-btn ${encryptPanelOpen ? 'active' : ''}`}
                    title="设为 AES-256-GCM 端到端加密笔记"
                    onClick={() => {
                      setEncTitleInput(extractPreviewSnippet(note.content, 24) || '私密加密档案');
                      setEncryptPanelOpen((v) => !v);
                    }}
                  >
                    <Lock size={14.5} />
                  </button>
                )}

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
                {!isLocked && (
                  <>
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
                  </>
                )}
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
                    {!isLocked && (
                      <>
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
                      </>
                    )}

                    {!isEncryptedNote && (
                      <button
                        type="button"
                        className="memo-menu-item"
                        onClick={() => {
                          setMenuOpen(false);
                          setEncTitleInput(extractPreviewSnippet(note.content, 24) || '私密加密档案');
                          setEncryptPanelOpen(true);
                        }}
                      >
                        <Lock size={14} />
                        <span>转为端到端加密笔记</span>
                      </button>
                    )}

                    {isEncryptedNote && !isLocked && (
                      <button
                        type="button"
                        className="memo-menu-item"
                        onClick={() => void handleRemoveEncryption()}
                      >
                        <Unlock size={14} />
                        <span>解除加密（恢复明文存储）</span>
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
              </>
            )}

            <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭窗口">
              <X size={16} />
            </button>
          </div>
        </header>

        <div className="reader-sheet-scroll" ref={scrollContainerRef}>
          {encryptPanelOpen && !isEncryptedNote && (
            <form className="vault-lock-panel" style={{ marginBottom: 22 }} onSubmit={handleConvertPlainToEncrypted}>
              <div className="vault-lock-head">
                <span className="vault-lock-icon">
                  <Lock size={17} />
                </span>
                <div>
                  <div className="vault-lock-title">将此笔记转为 AES-256-GCM 端到端加密</div>
                  <div className="vault-lock-sub">
                    加密后云端数据库、备份与 MCP 均只保留密文，请牢记独立解锁口令
                  </div>
                </div>
              </div>
              <div className="composer-vault-fields">
                <input
                  type="text"
                  className="input"
                  value={encTitleInput}
                  onChange={(e) => setEncTitleInput(e.target.value)}
                  placeholder="外显标题（不含敏感信息）"
                />
                <div className="auth-pwd-wrap">
                  <input
                    type={showEncPwd ? 'text' : 'password'}
                    className="input auth-pwd-input"
                    value={encPwdInput}
                    onChange={(e) => setEncPwdInput(e.target.value)}
                    placeholder="设置独立解锁口令（至少 4 位）"
                    autoFocus
                  />
                  <button
                    type="button"
                    className="icon-btn auth-pwd-toggle"
                    onClick={() => setShowEncPwd((v) => !v)}
                  >
                    {showEncPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setEncryptPanelOpen(false)}>
                  取消
                </button>
                <button type="submit" className="btn btn-primary" disabled={encryptingBusy}>
                  <Lock size={13.5} />
                  <span>{encryptingBusy ? '本地加密中…' : '确认加密保存'}</span>
                </button>
              </div>
            </form>
          )}

          {isLocked ? (
            <form className="vault-lock-panel" style={{ maxWidth: 520, margin: '24px auto' }} onSubmit={handleUnlockModal}>
              <div className="vault-lock-head">
                <span className="vault-lock-icon">
                  <Lock size={18} />
                </span>
                <div>
                  <div className="vault-lock-title">{encryptedMeta?.title || '加密保险箱笔记'}</div>
                  <div className="vault-lock-sub">
                    此笔记受 AES-256-GCM 端到端加密保护，请输入独立口令在浏览器本地解锁
                  </div>
                </div>
              </div>
              <div className="vault-unlock-row">
                <input
                  type="password"
                  className="input"
                  value={unlockInput}
                  onChange={(e) => setUnlockInput(e.target.value)}
                  placeholder="输入独立解锁口令…"
                  autoFocus
                />
                <button type="submit" className="btn btn-primary" disabled={unlocking || !unlockInput}>
                  <Unlock size={14} />
                  <span>{unlocking ? '解密中…' : '本地解锁'}</span>
                </button>
              </div>
            </form>
          ) : editing ? (
            <PaperEditor
              key={`modal-edit-${note.id}`}
              mode="edit"
              initialContent={effectiveContent}
              existingFiles={note.files || []}
              tags={tags}
              settings={settings}
              onCancel={() => setEditing(false)}
              onNotify={onNotify}
              onSubmit={async ({ content, newFiles, filesToDelete, updateTimestamp }) => {
                let payloadContent = content;
                if (isEncryptedNote && unlockedPwd && content.trim()) {
                  const extractedTags = Array.from(
                    content.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]+)/gu)
                  ).map((m) => m[1]);
                  payloadContent = await encryptVaultNote({
                    title: encryptedMeta?.title || '私密加密档案',
                    plaintext: content,
                    password: unlockedPwd,
                    tags:
                      extractedTags.length > 0
                        ? extractedTags
                        : encryptedMeta?.tags || ['保险箱'],
                  });
                }

                const res = await api.updateNote(note.id, {
                  content: payloadContent,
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
                  if (isEncryptedNote) {
                    setDecryptedText(content);
                  }
                  onNotify(isEncryptedNote ? '已重新加密并保存修改' : '已保存修改');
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
                  content={effectiveContent}
                  highlightQuery={highlightQuery}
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
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
