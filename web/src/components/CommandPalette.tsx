import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, FilePlus2, Moon, Search, Sun, X } from 'lucide-react';
import type { Note } from '../types/memo';
import { api } from '../lib/api';
import { extractPreviewSnippet } from '../lib/markdown';
import { formatRelativeTime } from '../lib/time';
import type { ResolvedTheme } from '../lib/theme';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  localNotes: Note[];
  resolvedTheme: ResolvedTheme;
  onToggleTheme: () => void;
  onFocusComposer: () => void;
  onApplySearchQuery: (q: string) => void;
  onSelectNote: (note: Note) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  localNotes,
  resolvedTheme,
  onToggleTheme,
  onFocusComposer,
  onApplySearchQuery,
  onSelectNote,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Note[]>([]);
  const [loading, setLoading] = useState(false);
  const [cursor, setCursor] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setCursor(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setLoading(false);
      return;
    }
    if (trimmed.length < 2) {
      // Backend FTS requires >= 2 chars; filter locally for 1-char query
      const qLower = trimmed.toLowerCase();
      setResults(
        localNotes.filter((n) => n.content.toLowerCase().includes(qLower)).slice(0, 8)
      );
      setLoading(false);
      return;
    }

    setLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.searchNotes({ q: trimmed, page: 1 });
        setResults(res.notes);
        setCursor(0);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => window.clearTimeout(timer);
  }, [query, open, localNotes]);

  const actions = useMemo(
    () => [
      {
        id: 'new',
        label: '新建速记',
        hint: '聚焦顶部编辑框',
        icon: <FilePlus2 size={15} />,
        run: () => {
          onClose();
          onFocusComposer();
        },
      },
      {
        id: 'theme',
        label: resolvedTheme === 'dark' ? '切换为浅色主题' : '切换为深色主题',
        hint: '外观切换',
        icon: resolvedTheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />,
        run: () => {
          onToggleTheme();
          onClose();
        },
      },
      {
        id: 'docs',
        label: '打开长文档知识库',
        hint: '/docs.html',
        icon: <BookOpen size={15} />,
        run: () => {
          window.location.href = '/docs.html';
        },
      },
    ],
    [resolvedTheme, onClose, onFocusComposer, onToggleTheme]
  );

  if (!open) return null;

  const trimmed = query.trim();
  const itemCount = trimmed ? results.length : actions.length;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown' && itemCount > 0) {
      e.preventDefault();
      setCursor((c) => (c + 1) % itemCount);
      return;
    }
    if (e.key === 'ArrowUp' && itemCount > 0) {
      e.preventDefault();
      setCursor((c) => (c - 1 + itemCount) % itemCount);
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (trimmed) {
        if (results[cursor]) {
          onSelectNote(results[cursor]);
          onClose();
        } else {
          onApplySearchQuery(trimmed);
          onClose();
        }
      } else if (actions[cursor]) {
        actions[cursor].run();
      }
    }
  };

  return (
    <div
      className="modal-backdrop top-align"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="全局搜索与命令面板"
    >
      <div className="cmd-panel" onClick={(e) => e.stopPropagation()} onKeyDown={handleKeyDown}>
        <div className="cmd-input-row">
          <Search size={16} style={{ color: 'var(--text-muted)' }} />
          <input
            ref={inputRef}
            type="text"
            className="cmd-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="输入关键词全库检索笔记 / 文件名，或选择下方快捷操作..."
          />
          {query && (
            <button type="button" className="icon-btn" onClick={() => setQuery('')} aria-label="清空">
              <X size={14} />
            </button>
          )}
          <kbd className="kbd">ESC</kbd>
        </div>

        <div className="cmd-results">
          {trimmed ? (
            loading ? (
              <div style={{ padding: '18px 12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
                正在全文检索...
              </div>
            ) : results.length === 0 ? (
              <div style={{ padding: '18px 12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
                未找到匹配「{trimmed}」的笔记
              </div>
            ) : (
              <>
                {results.map((note, idx) => (
                  <button
                    key={note.id}
                    type="button"
                    className={`cmd-item ${idx === cursor ? 'selected' : ''}`}
                    onClick={() => {
                      onSelectNote(note);
                      onClose();
                    }}
                  >
                    <div className="cmd-item-row">
                      <span className="cmd-item-title">
                        {extractPreviewSnippet(note.content, 80) || '[附件笔记]'}
                      </span>
                      <span className="cmd-item-meta tabular">{formatRelativeTime(note.updated_at)}</span>
                    </div>
                  </button>
                ))}
                {trimmed.length >= 2 && (
                  <button
                    type="button"
                    className="cmd-item"
                    onClick={() => {
                      onApplySearchQuery(trimmed);
                      onClose();
                    }}
                  >
                    <span style={{ fontSize: 12.5, color: 'var(--accent)' }}>
                      在信息流中筛选全部「{trimmed}」结果 →
                    </span>
                  </button>
                )}
              </>
            )
          ) : (
            actions.map((act, idx) => (
              <button
                key={act.id}
                type="button"
                className={`cmd-item ${idx === cursor ? 'selected' : ''}`}
                onClick={act.run}
              >
                <div className="cmd-item-row">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
                    {act.icon}
                    {act.label}
                  </span>
                  <span className="cmd-item-meta">{act.hint}</span>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
