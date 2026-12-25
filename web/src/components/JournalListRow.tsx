import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Check,
  Copy,
  Download,
  FileArchive,
  FileText,
  KeyRound,
  Lock,
  Maximize2,
  Pencil,
  Pin,
  Quote,
  Sparkles,
  Star,
} from 'lucide-react';
import type { Note } from '../types/memo';
import { extractPreviewSnippet, splitHighlightSegments } from '../lib/markdown';
import { classifyNote, KIND_LABELS } from '../lib/noteClassifier';
import { formatBytes, formatCardTime } from '../lib/time';

interface JournalListRowProps {
  note: Note;
  highlightQuery?: string | null;
  mergeMode: boolean;
  mergeSelected: boolean;
  onToggleMergeSelect: (id: number) => void;
  onOpenReader: (note: Note, startEdit?: boolean) => void;
  onNotify: (msg: string, kind?: 'info' | 'error') => void;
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

export const JournalListRow: React.FC<JournalListRowProps> = ({
  note,
  highlightQuery,
  mergeMode,
  mergeSelected,
  onToggleMergeSelect,
  onOpenReader,
  onNotify,
}) => {
  const [faviconFailed, setFaviconFailed] = useState(false);
  const classified = useMemo(() => classifyNote(note), [note]);

  const subtitle = useMemo(() => {
    if (classified.isEncrypted) {
      return 'AES-256-GCM 端到端加密保护 · 点击输入口令解锁';
    }
    if (classified.kind === 'bookmark') {
      const parts = [classified.host];
      if (classified.description) parts.push(classified.description.replace(/\s+/g, ' '));
      if (classified.fields.length > 0) parts.push(`含 ${classified.fields.length} 项账号凭据`);
      return parts.filter(Boolean).join(' · ');
    }
    if (classified.kind === 'vault') {
      return classified.fields.map((f) => f.label).join(' / ');
    }
    if (classified.kind === 'file') {
      const first = classified.files[0];
      if (!first) return '';
      return `${first.file.name} (${formatBytes(first.file.size)})`;
    }
    if (classified.kind === 'article') {
      return `约 ${classified.readingMinutes} 分钟阅读 · ${note.content.trim().length} 字${
        classified.host ? ` · ${classified.host}` : ''
      }`;
    }
    return extractPreviewSnippet(note.content, 110);
  }, [classified, note.content]);

  const primaryTitle =
    classified.kind === 'bookmark'
      ? classified.description || classified.host || '书签'
      : classified.kind === 'quote'
      ? extractPreviewSnippet(note.content, 80)
      : classified.title;

  const renderIcon = () => {
    if (classified.isEncrypted) {
      return <Lock size={16} />;
    }
    if (classified.kind === 'bookmark' && classified.host && !faviconFailed) {
      return (
        <img
          src={`https://favicon.im/${classified.host}?larger=true`}
          alt=""
          onError={() => setFaviconFailed(true)}
        />
      );
    }
    switch (classified.kind) {
      case 'bookmark':
        return <Bookmark size={16} />;
      case 'vault':
        return <KeyRound size={16} />;
      case 'file':
        return <FileArchive size={16} />;
      case 'article':
        return <BookOpen size={16} />;
      case 'quote':
        return <Quote size={16} />;
      default:
        return note.files?.length ? <FileText size={16} /> : <Sparkles size={16} />;
    }
  };

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(note.content);
      onNotify('已复制内容');
    } catch {
      onNotify('复制失败', 'error');
    }
  };

  return (
    <div
      className={`list-row ${mergeSelected ? 'merge-selected' : ''}`}
      role="button"
      tabIndex={0}
      onClick={() => (mergeMode ? onToggleMergeSelect(note.id) : onOpenReader(note, false))}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (mergeMode) onToggleMergeSelect(note.id);
          else onOpenReader(note, false);
        }
      }}
    >
      <div className="list-row-left">
        <div className={`list-row-icon ${classified.kind} ${classified.isEncrypted ? 'encrypted' : ''}`}>
          {renderIcon()}
        </div>
        <div className="list-row-main">
          <div className="list-row-title">
            <HighlightText text={primaryTitle} query={highlightQuery} />
          </div>
          {subtitle && (
            <div className="list-row-sub">
              <HighlightText text={subtitle} query={highlightQuery} />
            </div>
          )}
        </div>
      </div>

      <div className="list-row-right">
        {Boolean(note.is_pinned) && <Pin size={13} style={{ color: 'var(--accent)' }} />}
        {Boolean(note.is_favorited) && <Star size={13} style={{ color: 'var(--star-color)' }} />}

        <span className={`kind-badge ${classified.kind} ${classified.isEncrypted ? 'encrypted' : ''}`}>
          <span>{classified.isEncrypted ? '保险箱' : KIND_LABELS[classified.kind]}</span>
        </span>

        <span className="journal-date-text tabular" style={{ minWidth: 96, textAlign: 'right' }}>
          {formatCardTime(note.updated_at)}
        </span>

        {mergeMode ? (
          <span className={`merge-check-ring ${mergeSelected ? 'checked' : ''}`}>
            <Check size={13} />
          </span>
        ) : (
          <div className="list-row-ops" onClick={(e) => e.stopPropagation()}>
            {classified.url && (
              <a
                href={classified.url}
                target="_blank"
                rel="noopener noreferrer"
                className="icon-btn"
                title="访问原网页"
              >
                <ArrowUpRight size={14} />
              </a>
            )}
            {classified.kind === 'file' && classified.files[0] && (
              <a
                href={`/api/files/${note.id}/${classified.files[0].file.id}`}
                className="icon-btn"
                title="下载文件"
              >
                <Download size={14} />
              </a>
            )}
            {!classified.isEncrypted && (
              <>
                <button type="button" className="icon-btn" title="复制原文" onClick={handleCopy}>
                  <Copy size={13.5} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title="编辑"
                  onClick={() => onOpenReader(note, true)}
                >
                  <Pencil size={13.5} />
                </button>
              </>
            )}
            <button
              type="button"
              className="icon-btn"
              title="大窗阅读"
              onClick={() => onOpenReader(note, false)}
            >
              <Maximize2 size={13.5} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
