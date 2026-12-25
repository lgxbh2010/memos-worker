import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  ListTree,
  Lock,
  Moon,
  Paperclip,
  Sun,
  Unlock,
} from 'lucide-react';
import type { Note, PublicNote } from '../types/memo';
import { api } from '../lib/api';
import {
  decryptVaultNote,
  isEncryptedVaultContent,
  parseEncryptedVaultMeta,
} from '../lib/cryptoVault';
import {
  copyRichHtmlFromElement,
  exportNoteAsLongImage,
  type TocHeading,
} from '../lib/exportUtils';
import {
  ATMOSPHERE_OPTIONS,
  applyAtmosphere,
  getAtmosphere,
  getLastLightAtmosphere,
  type AtmosphereId,
  type ResolvedTheme,
} from '../lib/theme';
import { formatBytes, formatFullTime } from '../lib/time';
import { Lightbox } from '../components/Lightbox';
import { MarkdownBody } from '../components/MarkdownBody';
import { ToastStack, type ToastItem } from '../components/Toast';

export const ShareApp: React.FC = () => {
  const params = new URLSearchParams(window.location.search);
  const publicId = params.get('id');

  const [note, setNote] = useState<PublicNote | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ images: string[]; index: number } | null>(null);
  const [atmosphere, setAtmosphere] = useState<AtmosphereId>(() => getAtmosphere());
  const resolvedTheme: ResolvedTheme = atmosphere === 'midnight' ? 'dark' : 'light';

  const [tocOpen, setTocOpen] = useState(true);
  const [headings, setHeadings] = useState<TocHeading[]>([]);
  const [vaultPwd, setVaultPwd] = useState('');
  const [decryptedText, setDecryptedText] = useState<string | null>(null);
  const [vaultErr, setVaultErr] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const mdWrapRef = useRef<HTMLDivElement>(null);
  const toastSeq = useRef(1);

  const notify = useCallback((message: string, kind: 'info' | 'error' = 'info') => {
    const id = toastSeq.current++;
    setToasts((prev) => [...prev, { id, message, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2500);
  }, []);

  useEffect(() => {
    if (!publicId) {
      setError('缺少分享编号');
      setLoading(false);
      return;
    }
    api
      .getPublicNote(publicId)
      .then((res) => setNote(res))
      .catch((err) => setError(err instanceof Error ? err.message : '分享链接不存在或已过期'))
      .finally(() => setLoading(false));
  }, [publicId]);

  const activeContent = decryptedText ?? note?.content ?? '';
  const isEncrypted = Boolean(note && isEncryptedVaultContent(note.content) && decryptedText === null);
  const encryptedMeta = note && isEncrypted ? parseEncryptedVaultMeta(note.content) : null;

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
    if (!activeContent || isEncrypted) {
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
          const level = /^H[1-4]$/.test(tag)
            ? Number(tag.slice(1)) || 2
            : /^[一二三四五六七八九十]+[、.．]/.test(txt)
            ? 1
            : 2;
          return { index: i, level, text: txt };
        })
      );
    }, 35);
    return () => window.clearTimeout(timer);
  }, [activeContent, isEncrypted]);

  const handleSelectAtmosphere = (id: AtmosphereId) => {
    const res = applyAtmosphere(id);
    setAtmosphere(res.atmosphere);
  };

  const handleToggleTheme = () => {
    const next: AtmosphereId =
      atmosphere === 'midnight' ? getLastLightAtmosphere() : 'midnight';
    handleSelectAtmosphere(next);
  };

  const handleCopyRich = async () => {
    if (!activeContent || isEncrypted) return;
    const mdRoot = mdWrapRef.current?.querySelector('.md-content') as HTMLElement | null;
    try {
      if (mdRoot) {
        const mode = await copyRichHtmlFromElement(mdRoot, activeContent);
        notify(mode === 'rich' ? '已带排版复制（可粘贴至公众号/飞书）' : '已复制文本内容');
      } else {
        await navigator.clipboard.writeText(activeContent);
        notify('已复制文本内容');
      }
    } catch {
      notify('复制失败', 'error');
    }
  };

  const handleExportImage = () => {
    if (!note || isEncrypted) return;
    const syntheticNote: Note = {
      id: 0,
      content: activeContent,
      files: note.files || [],
      created_at: note.created_at || note.updated_at,
      updated_at: note.updated_at,
      is_pinned: false,
      is_favorited: false,
      is_archived: false,
    };
    exportNoteAsLongImage(syntheticNote);
    notify('正在导出高清长图…');
  };

  const handleUnlockShare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!note) return;
    setUnlocking(true);
    setVaultErr(null);
    try {
      const plain = await decryptVaultNote(note.content, vaultPwd);
      setDecryptedText(plain);
      setVaultPwd('');
      notify('已在浏览器本地成功解密');
    } catch (err) {
      setVaultErr(err instanceof Error ? err.message : '口令错误');
    } finally {
      setUnlocking(false);
    }
  };

  const handleJumpToHeading = (idx: number) => {
    const mdRoot = mdWrapRef.current?.querySelector('.md-content');
    if (!mdRoot) return;
    const target = findTocElements(mdRoot)[idx];
    if (!target) return;
    const y = target.getBoundingClientRect().top + window.scrollY - 84;
    window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
  };

  return (
    <>
      <div className="ambient-backdrop" aria-hidden="true" />

      <header className="top-navbar">
        <div className="top-navbar-inner">
          <div className="top-nav-left">
            <a href="/" className="brand">
              <span className="brand-mark" aria-hidden="true">
                M
              </span>
              <span>Memos</span>
            </a>
            <span className="share-nav-tag">公开分享</span>
          </div>

          <div className="top-nav-right">
            {note && !isEncrypted && (
              <>
                <button
                  type="button"
                  className="btn share-nav-btn desktop-nav-only"
                  onClick={() => void handleCopyRich()}
                  title="带排版复制"
                >
                  <Copy size={13.5} />
                  <span>复制排版</span>
                </button>
                <button
                  type="button"
                  className="btn share-nav-btn desktop-nav-only"
                  onClick={handleExportImage}
                  title="导出高清长图"
                >
                  <ImageIcon size={13.5} />
                  <span>导出长图</span>
                </button>
              </>
            )}
            {publicId && note && !isEncrypted && (
              <a
                href={`/api/public/note/raw/${encodeURIComponent(publicId)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn share-nav-btn"
              >
                <FileText size={13.5} />
                <span>Raw 原文</span>
              </a>
            )}

            <div className="atmo-dots desktop-nav-only" role="radiogroup" aria-label="画廊主题">
              {ATMOSPHERE_OPTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={atmosphere === item.id}
                  className={`atmo-dot-btn ${atmosphere === item.id ? 'active' : ''}`}
                  style={{ background: item.swatch }}
                  title={item.label}
                  aria-label={item.label}
                  onClick={() => handleSelectAtmosphere(item.id)}
                />
              ))}
            </div>

            <button
              type="button"
              className="icon-btn"
              onClick={handleToggleTheme}
              aria-label="切换明暗"
              title="切换明暗主题"
            >
              {resolvedTheme === 'dark' ? <Sun size={15.5} /> : <Moon size={15.5} />}
            </button>
          </div>
        </div>
      </header>

      <div className="share-shell">
        <div className="share-container">
          {loading ? (
            <div className="share-card">
              <div style={{ color: 'var(--ink-muted)', fontSize: 13 }}>正在载入分享纸面…</div>
            </div>
          ) : error || !note ? (
            <div className="share-card">
              <h2 style={{ margin: '0 0 8px', fontSize: 18 }}>无法访问此分享</h2>
              <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: 15 }}>
                {error || '该分享链接已被撤销或已过期。'}
              </p>
            </div>
          ) : (
            <article className="share-card share-card-v13">
              <div className="share-card-meta tabular">
                <span>更新于 {formatFullTime(note.updated_at)}</span>
                {!isEncrypted && <span>· {activeContent.trim().length} 字</span>}
                {decryptedText !== null && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ height: 26, padding: '0 8px' }}
                    onClick={() => setDecryptedText(null)}
                  >
                    <Lock size={13} />
                    <span>重新上锁</span>
                  </button>
                )}
              </div>

              {isEncrypted ? (
                <form className="vault-lock-panel" onSubmit={handleUnlockShare}>
                  <div className="vault-lock-head">
                    <span className="vault-lock-icon">
                      <Lock size={18} />
                    </span>
                    <div>
                      <div className="vault-lock-title">{encryptedMeta?.title || '加密分享内容'}</div>
                      <div className="vault-lock-sub">
                        此笔记采用 AES-256-GCM 端到端加密，请输入独立口令在本地解锁
                      </div>
                    </div>
                  </div>
                  {vaultErr && <div className="error-banner" style={{ marginBottom: 0 }}>{vaultErr}</div>}
                  <div className="vault-unlock-row">
                    <input
                      type="password"
                      className="input"
                      value={vaultPwd}
                      onChange={(e) => setVaultPwd(e.target.value)}
                      placeholder="输入解锁口令…"
                      autoFocus
                    />
                    <button type="submit" className="btn btn-primary" disabled={unlocking || !vaultPwd}>
                      <Unlock size={14} />
                      <span>{unlocking ? '解密中…' : '本地解锁'}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  {headings.length >= 2 && (
                    <nav className="reader-toc" aria-label="文章目录" style={{ marginBottom: 22 }}>
                      <button
                        type="button"
                        className="reader-toc-toggle"
                        onClick={() => setTocOpen((v) => !v)}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <ListTree size={14} />
                          <span>内容目录（{headings.length} 节）</span>
                        </span>
                        {tocOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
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

                  <div ref={mdWrapRef}>
                    <MarkdownBody
                      content={activeContent}
                      onImageClick={(src, all) =>
                        setLightbox({ images: all, index: Math.max(0, all.indexOf(src)) })
                      }
                      onCopySuccess={() => notify('代码已复制')}
                    />
                  </div>
                </>
              )}

              {note.files && note.files.length > 0 && (
                <div className="memo-attachments" style={{ marginTop: 22 }}>
                  {note.files.map((file, idx) => {
                    const href = file.public_url || '#';
                    return (
                      <div key={file.id || idx} className="attachment-pill">
                        <Paperclip size={13.5} />
                        <span>{file.name}</span>
                        <span className="tabular" style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
                          {formatBytes(file.size)}
                        </span>
                        {file.public_url && (
                          <div className="attachment-pill-actions">
                            <a href={href} target="_blank" rel="noopener noreferrer" title="打开">
                              <ExternalLink size={13.5} />
                            </a>
                            <a href={href} download={file.name} title="下载">
                              <Download size={13.5} />
                            </a>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </article>
          )}
        </div>
      </div>

      {lightbox && (
        <Lightbox
          images={lightbox.images}
          index={lightbox.index}
          onClose={() => setLightbox(null)}
          onChangeIndex={(i) => setLightbox((prev) => (prev ? { ...prev, index: i } : null))}
        />
      )}
      <ToastStack toasts={toasts} />
    </>
  );
};
