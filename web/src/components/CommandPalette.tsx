import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  FilePlus2,
  FileText,
  Hash,
  KeyRound,
  Lock,
  Moon,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import type { DocsNode, Note, TagInfo } from '../types/memo';
import { api } from '../lib/api';
import { extractPreviewSnippet, splitHighlightSegments } from '../lib/markdown';
import type { NoteCardKind } from '../lib/noteClassifier';
import type { ResolvedTheme } from '../lib/theme';
import { formatRelativeTime } from '../lib/time';

interface FlatDocItem {
  id: string;
  title: string;
  pathLabel: string;
}

function flattenDocFiles(nodes: DocsNode[], prefix: string[] = []): FlatDocItem[] {
  const out: FlatDocItem[] = [];
  for (const n of nodes) {
    if (n.type === 'file') {
      out.push({
        id: n.id,
        title: n.title,
        pathLabel: prefix.length > 0 ? `${prefix.join(' / ')} / ${n.title}` : n.title,
      });
    }
    if (n.children && n.children.length > 0) {
      out.push(...flattenDocFiles(n.children, [...prefix, n.title]));
    }
  }
  return out;
}

function HighlightText({ text, query }: { text: string; query: string }) {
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

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  localNotes: Note[];
  tags?: TagInfo[];
  resolvedTheme: ResolvedTheme;
  onToggleTheme: () => void;
  onFocusComposer: () => void;
  onFocusVaultComposer?: () => void;
  onOpenSettings?: () => void;
  onSelectKindFilter?: (kind: NoteCardKind) => void;
  onSelectTagFilter?: (tag: string) => void;
  onApplySearchQuery: (q: string) => void;
  onSelectNote: (note: Note) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  localNotes,
  tags = [],
  resolvedTheme,
  onToggleTheme,
  onFocusComposer,
  onFocusVaultComposer,
  onOpenSettings,
  onSelectKindFilter,
  onSelectTagFilter,
  onApplySearchQuery,
  onSelectNote,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Note[]>([]);
  const [docItems, setDocItems] = useState<FlatDocItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [cursor, setCursor] = useState(0);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setCursor(0);
    window.setTimeout(() => inputRef.current?.focus(), 20);
    api
      .getDocsTree()
      .then((tree) => setDocItems(flattenDocFiles(tree)))
      .catch(() => setDocItems([]));
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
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
        const qLower = trimmed.toLowerCase();
        setResults(localNotes.filter((n) => n.content.toLowerCase().includes(qLower)).slice(0, 8));
      } finally {
        setLoading(false);
      }
    }, 160);

    return () => window.clearTimeout(timer);
  }, [query, open, localNotes]);

  const actions = useMemo(
    () => [
      {
        id: 'new',
        label: '新建速记',
        hint: '聚焦顶部输入区',
        icon: <FilePlus2 size={15} />,
        run: () => {
          onClose();
          onFocusComposer();
        },
      },
      {
        id: 'new-vault',
        label: '新建加密保险箱笔记',
        hint: 'AES-256-GCM 本地加密',
        icon: <Lock size={15} />,
        run: () => {
          onClose();
          if (onFocusVaultComposer) onFocusVaultComposer();
          else onFocusComposer();
        },
      },
      {
        id: 'filter-vault',
        label: '只看凭据与加密保险箱',
        hint: '分类快筛',
        icon: <KeyRound size={15} />,
        run: () => {
          onSelectKindFilter?.('vault');
          onClose();
        },
      },
      {
        id: 'filter-bookmark',
        label: '只看网页书签收藏',
        hint: '分类快筛',
        icon: <Bookmark size={15} />,
        run: () => {
          onSelectKindFilter?.('bookmark');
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
      {
        id: 'settings',
        label: '偏好设置、MCP 与备份恢复',
        hint: '全库管理',
        icon: <Settings size={15} />,
        run: () => {
          onClose();
          onOpenSettings?.();
        },
      },
      {
        id: 'theme',
        label: resolvedTheme === 'dark' ? '切换为浅色主题' : '切换为静夜墨蓝深色',
        hint: '外观切换',
        icon: resolvedTheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />,
        run: () => {
          onToggleTheme();
          onClose();
        },
      },
    ],
    [
      resolvedTheme,
      onClose,
      onFocusComposer,
      onFocusVaultComposer,
      onOpenSettings,
      onSelectKindFilter,
      onToggleTheme,
    ]
  );

  const trimmed = query.trim();
  const cleanTagQ = trimmed.replace(/^#/, '').toLowerCase();

  const matchedTags = useMemo(() => {
    if (!trimmed) return [];
    return tags
      .filter((t) => t.name.toLowerCase().includes(cleanTagQ))
      .slice(0, 4);
  }, [tags, trimmed, cleanTagQ]);

  const matchedDocs = useMemo(() => {
    if (!trimmed) return [];
    const lower = trimmed.toLowerCase();
    return docItems
      .filter((d) => d.pathLabel.toLowerCase().includes(lower))
      .slice(0, 4);
  }, [docItems, trimmed]);

  type CombinedEntry =
    | { kind: 'tag'; tag: TagInfo }
    | { kind: 'doc'; doc: FlatDocItem }
    | { kind: 'note'; note: Note };

  const searchEntries = useMemo<CombinedEntry[]>(() => {
    if (!trimmed) return [];
    return [
      ...matchedTags.map((tag): CombinedEntry => ({ kind: 'tag', tag })),
      ...matchedDocs.map((doc): CombinedEntry => ({ kind: 'doc', doc })),
      ...results.map((note): CombinedEntry => ({ kind: 'note', note })),
    ];
  }, [trimmed, matchedTags, matchedDocs, results]);

  if (!open) return null;

  const itemCount = trimmed ? searchEntries.length : actions.length;

  const runEntry = (entry: CombinedEntry) => {
    if (entry.kind === 'tag') {
      onSelectTagFilter?.(entry.tag.name);
      onClose();
    } else if (entry.kind === 'doc') {
      window.location.href = `/docs.html?id=${encodeURIComponent(entry.doc.id)}`;
    } else {
      onSelectNote(entry.note);
      onClose();
    }
  };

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
        if (searchEntries[cursor]) {
          runEntry(searchEntries[cursor]);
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
          <Search size={16} style={{ color: 'var(--ink-muted)' }} />
          <input
            ref={inputRef}
            type="text"
            className="cmd-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="全库检索笔记、长文档、#标签、IP 或文件名…"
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
            loading && searchEntries.length === 0 ? (
              <div style={{ padding: '18px 12px', textAlign: 'center', color: 'var(--ink-muted)', fontSize: 13 }}>
                正在跨库检索…
              </div>
            ) : searchEntries.length === 0 ? (
              <div style={{ padding: '18px 12px', textAlign: 'center', color: 'var(--ink-muted)', fontSize: 13 }}>
                未找到匹配「{trimmed}」的笔记或文档
              </div>
            ) : (
              <>
                {searchEntries.map((entry, idx) => {
                  if (entry.kind === 'tag') {
                    return (
                      <button
                        key={`tag-${entry.tag.name}`}
                        type="button"
                        className={`cmd-item ${idx === cursor ? 'selected' : ''}`}
                        onClick={() => runEntry(entry)}
                      >
                        <div className="cmd-item-row">
                          <span className="cmd-item-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <Hash size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                            <span>
                              筛选标签：<HighlightText text={entry.tag.name} query={cleanTagQ} />
                            </span>
                          </span>
                          <span className="cmd-item-meta tabular">{entry.tag.count} 篇</span>
                        </div>
                      </button>
                    );
                  }

                  if (entry.kind === 'doc') {
                    return (
                      <button
                        key={`doc-${entry.doc.id}`}
                        type="button"
                        className={`cmd-item ${idx === cursor ? 'selected' : ''}`}
                        onClick={() => runEntry(entry)}
                      >
                        <div className="cmd-item-row">
                          <span className="cmd-item-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                            <FileText size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                            <span>
                              <HighlightText text={entry.doc.pathLabel} query={trimmed} />
                            </span>
                          </span>
                          <span className="cmd-item-meta">长文档 ↗</span>
                        </div>
                      </button>
                    );
                  }

                  return (
                    <button
                      key={`note-${entry.note.id}`}
                      type="button"
                      className={`cmd-item ${idx === cursor ? 'selected' : ''}`}
                      onClick={() => runEntry(entry)}
                    >
                      <div className="cmd-item-row">
                        <span className="cmd-item-title">
                          <HighlightText
                            text={extractPreviewSnippet(entry.note.content, 80) || '[附件笔记]'}
                            query={trimmed}
                          />
                        </span>
                        <span className="cmd-item-meta tabular">
                          {formatRelativeTime(entry.note.updated_at)}
                        </span>
                      </div>
                    </button>
                  );
                })}
                <button
                  type="button"
                  className="cmd-item"
                  onClick={() => {
                    onApplySearchQuery(trimmed);
                    onClose();
                  }}
                >
                  <span style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 600 }}>
                    在画廊中筛选全部「{trimmed}」结果 →
                  </span>
                </button>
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
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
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
