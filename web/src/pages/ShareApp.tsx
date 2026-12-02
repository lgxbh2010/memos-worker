import React, { useEffect, useState } from 'react';
import { BookText, Download, ExternalLink, FileText, Moon, Paperclip, Sun } from 'lucide-react';
import type { PublicNote } from '../types/memo';
import { api } from '../lib/api';
import { formatBytes, formatFullTime } from '../lib/time';
import {
  applyTheme,
  cycleThemePreference,
  getThemePreference,
  resolveTheme,
  type ResolvedTheme,
  type ThemePreference,
} from '../lib/theme';
import { MarkdownBody } from '../components/MarkdownBody';
import { Lightbox } from '../components/Lightbox';

export const ShareApp: React.FC = () => {
  const params = new URLSearchParams(window.location.search);
  const publicId = params.get('id');

  const [note, setNote] = useState<PublicNote | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ images: string[]; index: number } | null>(null);
  const [themePref, setThemePref] = useState<ThemePreference>(() => getThemePreference());
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveTheme(getThemePreference())
  );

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

  const handleToggleTheme = () => {
    const next = cycleThemePreference(themePref);
    setThemePref(next);
    setResolvedTheme(applyTheme(next));
  };

  return (
    <div className="share-shell">
      <div className="share-container">
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <a href="/" className="brand" style={{ textDecoration: 'none' }}>
            <span className="brand-mark">
              <BookText size={14} strokeWidth={1.8} />
            </span>
            <span>Memos · 公开分享</span>
          </a>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {publicId && note && (
              <a
                href={`/api/public/note/raw/${encodeURIComponent(publicId)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn"
              >
                <FileText size={14} />
                <span>Raw 原文</span>
              </a>
            )}
            <button type="button" className="icon-btn" onClick={handleToggleTheme} aria-label="切换主题">
              {resolvedTheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
          </div>
        </header>

        {loading ? (
          <div className="share-card">
            <div className="mono" style={{ color: 'var(--text-muted)', fontSize: 13 }}>
              正在加载分享内容...
            </div>
          </div>
        ) : error || !note ? (
          <div className="share-card">
            <h2 style={{ margin: '0 0 8px', fontSize: 16 }}>无法访问此分享</h2>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 14 }}>
              {error || '该分享链接已被撤销或已过期。'}
            </p>
          </div>
        ) : (
          <article className="share-card">
            <div className="memo-meta" style={{ marginBottom: 14 }}>
              <span>更新于 {formatFullTime(note.updated_at)}</span>
            </div>

            <MarkdownBody
              content={note.content}
              onImageClick={(src, all) =>
                setLightbox({ images: all, index: Math.max(0, all.indexOf(src)) })
              }
            />

            {note.files && note.files.length > 0 && (
              <div className="memo-attachments" style={{ marginTop: 18 }}>
                {note.files.map((file, idx) => {
                  const href = file.public_url || '#';
                  return (
                    <div key={file.id || idx} className="attachment-pill">
                      <Paperclip size={13} />
                      <span>{file.name}</span>
                      <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {formatBytes(file.size)}
                      </span>
                      {file.public_url && (
                        <div className="attachment-pill-actions">
                          <a href={href} target="_blank" rel="noopener noreferrer" title="打开">
                            <ExternalLink size={13} />
                          </a>
                          <a href={href} download={file.name} title="下载">
                            <Download size={13} />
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

      {lightbox && (
        <Lightbox
          images={lightbox.images}
          index={lightbox.index}
          onClose={() => setLightbox(null)}
          onChangeIndex={(next) => setLightbox((prev) => (prev ? { ...prev, index: next } : null))}
        />
      )}
    </div>
  );
};
