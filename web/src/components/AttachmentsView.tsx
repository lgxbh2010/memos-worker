import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Download,
  ExternalLink,
  File as FileIcon,
  Film,
  Search,
  X,
} from 'lucide-react';
import type { AttachmentItem } from '../types/memo';
import { api } from '../lib/api';
import { formatBytes, formatRelativeTime } from '../lib/time';

interface AttachmentsViewProps {
  onImageClick: (src: string, all: string[]) => void;
  onOpenNoteById?: (noteId: number) => void;
  onNotify: (msg: string, kind?: 'info' | 'error') => void;
}

export const AttachmentsView: React.FC<AttachmentsViewProps> = ({
  onImageClick,
  onOpenNoteById,
  onNotify,
}) => {
  const [items, setItems] = useState<AttachmentItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'image' | 'file'>('all');
  const [searchText, setSearchText] = useState('');

  const loadPage = async (targetPage: number, append: boolean) => {
    setLoading(true);
    try {
      const res = await api.getAttachments(targetPage);
      setItems((prev) => (append ? [...prev, ...res.attachments] : res.attachments));
      setHasMore(res.hasMore);
      setPage(targetPage);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '加载附件失败', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPage(1, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === 'image' && item.type !== 'image') return false;
      if (filter === 'file' && item.type === 'image') return false;
      if (!q) return true;
      const nameHit = (item.name || '').toLowerCase().includes(q);
      const idHit = `#${item.noteId}`.includes(q) || String(item.noteId).includes(q);
      return nameHit || idHit;
    });
  }, [items, filter, searchText]);

  const allImages = useMemo(
    () => filtered.filter((i) => i.type === 'image' && i.url).map((i) => i.url as string),
    [filtered]
  );

  const renderNoteJump = (noteId: number) =>
    onOpenNoteById ? (
      <button
        type="button"
        className="att-note-jump tabular"
        onClick={() => onOpenNoteById(noteId)}
        title={`打开原笔记 #${noteId}`}
      >
        <span>笔记 #{noteId}</span>
        <ArrowUpRight size={12.5} />
      </button>
    ) : (
      <span className="tabular">#{noteId}</span>
    );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="attachments-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div className="segmented">
            {(
              [
                { id: 'all', label: '全部附件' },
                { id: 'image', label: '图片' },
                { id: 'file', label: '文件与音视频' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                className={filter === f.id ? 'active' : ''}
                onClick={() => setFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="att-search-box">
            <Search size={14} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="按文件名或 #笔记编号 筛选…"
            />
            {searchText && (
              <button
                type="button"
                className="icon-btn"
                style={{ width: 22, height: 22 }}
                onClick={() => setSearchText('')}
                aria-label="清除附件筛选"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        <span className="tabular" style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
          共 {filtered.length} 项
        </span>
      </div>

      {loading && items.length === 0 ? (
        <div className="empty-state" style={{ boxShadow: 'none', background: 'var(--bg-slot)', border: 'none' }}>
          <p>正在加载附件库…</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state" style={{ boxShadow: 'none', background: 'var(--bg-slot)', border: 'none' }}>
          <p>{searchText ? '未找到匹配的附件记录' : '暂无附件记录'}</p>
        </div>
      ) : (
        <div className="attachments-grid">
          {filtered.map((item, idx) => {
            if (item.type === 'image' && item.url) {
              return (
                <div className="att-card att-card-v13" key={`${item.noteId}-${idx}`}>
                  <img
                    className="att-thumb"
                    src={item.url}
                    alt="笔记图片"
                    loading="lazy"
                    onClick={() => onImageClick(item.url!, allImages)}
                  />
                  <div className="att-meta">
                    {renderNoteJump(item.noteId)}
                    <span className="tabular">{formatRelativeTime(item.timestamp)}</span>
                  </div>
                </div>
              );
            }

            if (item.type === 'video' && item.url) {
              return (
                <div className="att-card att-card-v13" key={`${item.noteId}-v-${idx}`}>
                  <div className="att-file-box">
                    <Film size={24} style={{ color: 'var(--accent)' }} />
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontSize: 13, fontWeight: 600, color: 'var(--accent)' }}
                    >
                      播放视频
                    </a>
                  </div>
                  <div className="att-meta">
                    {renderNoteJump(item.noteId)}
                    <span className="tabular">{formatRelativeTime(item.timestamp)}</span>
                  </div>
                </div>
              );
            }

            const fileUrl = `/api/files/${item.noteId}/${item.id}`;
            return (
              <div className="att-card att-card-v13" key={`${item.noteId}-${item.id}-${idx}`}>
                <div className="att-file-box">
                  <FileIcon size={24} style={{ color: 'var(--accent)' }} />
                  <span className="att-file-title" title={item.name || '未命名文件'}>
                    {item.name || '未命名文件'}
                  </span>
                  <span className="tabular" style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
                    {formatBytes(item.size)}
                  </span>
                </div>
                <div className="att-meta">
                  {renderNoteJump(item.noteId)}
                  <div style={{ display: 'inline-flex', gap: 8 }}>
                    <a href={`${fileUrl}?preview=true`} target="_blank" rel="noopener noreferrer" title="预览">
                      <ExternalLink size={14} />
                    </a>
                    <a href={fileUrl} title="下载">
                      <Download size={14} />
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {hasMore && (
        <button
          type="button"
          className="btn"
          style={{ alignSelf: 'center' }}
          disabled={loading}
          onClick={() => void loadPage(page + 1, true)}
        >
          {loading ? '加载中…' : '加载更多附件'}
        </button>
      )}
    </div>
  );
};
