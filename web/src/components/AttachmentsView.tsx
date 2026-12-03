import React, { useEffect, useState } from 'react';
import { Download, ExternalLink, File as FileIcon, Film } from 'lucide-react';
import type { AttachmentItem } from '../types/memo';
import { api } from '../lib/api';
import { formatBytes, formatRelativeTime } from '../lib/time';

interface AttachmentsViewProps {
  onImageClick: (src: string, all: string[]) => void;
  onNotify: (msg: string, kind?: 'info' | 'error') => void;
}

export const AttachmentsView: React.FC<AttachmentsViewProps> = ({
  onImageClick,
  onNotify,
}) => {
  const [items, setItems] = useState<AttachmentItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'image' | 'file'>('all');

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

  const filtered = items.filter((item) => {
    if (filter === 'all') return true;
    if (filter === 'image') return item.type === 'image';
    return item.type !== 'image';
  });

  const allImages = filtered
    .filter((i) => i.type === 'image' && i.url)
    .map((i) => i.url as string);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div className="segmented">
          {(
            [
              { id: 'all', label: '全部' },
              { id: 'image', label: '图片' },
              { id: 'file', label: '文件' },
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
        <span className="tabular" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
          共 {filtered.length} 项
        </span>
      </div>

      {loading && items.length === 0 ? (
        <div className="empty-state">
          <p>正在加载附件...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <p>暂无附件记录</p>
        </div>
      ) : (
        <div className="attachments-grid">
          {filtered.map((item, idx) => {
            if (item.type === 'image' && item.url) {
              return (
                <div className="att-card" key={`${item.noteId}-${idx}`}>
                  <img
                    className="att-thumb"
                    src={item.url}
                    alt="笔记图片"
                    loading="lazy"
                    onClick={() => onImageClick(item.url!, allImages)}
                  />
                  <div className="att-meta">
                    <span className="mono">#{item.noteId}</span>
                    <span>{formatRelativeTime(item.timestamp)}</span>
                  </div>
                </div>
              );
            }

            if (item.type === 'video' && item.url) {
              return (
                <div className="att-card" key={`${item.noteId}-v-${idx}`}>
                  <div className="att-file-box">
                    <Film size={24} />
                    <a href={item.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12 }}>
                      打开视频
                    </a>
                  </div>
                  <div className="att-meta">
                    <span className="mono">#{item.noteId}</span>
                    <span>{formatRelativeTime(item.timestamp)}</span>
                  </div>
                </div>
              );
            }

            const fileUrl = `/api/files/${item.noteId}/${item.id}`;
            return (
              <div className="att-card" key={`${item.noteId}-${item.id}-${idx}`}>
                <div className="att-file-box">
                  <FileIcon size={24} />
                  <span
                    style={{
                      fontSize: 12.5,
                      textAlign: 'center',
                      wordBreak: 'break-all',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {item.name || '未命名文件'}
                  </span>
                  <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {formatBytes(item.size)}
                  </span>
                </div>
                <div className="att-meta">
                  <span className="mono">#{item.noteId}</span>
                  <div style={{ display: 'inline-flex', gap: 8 }}>
                    <a href={`${fileUrl}?preview=true`} target="_blank" rel="noopener noreferrer" title="预览">
                      <ExternalLink size={13} />
                    </a>
                    <a href={fileUrl} title="下载">
                      <Download size={13} />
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
          {loading ? '加载中...' : '加载更多附件'}
        </button>
      )}
    </div>
  );
};
