import React, { useEffect, useState } from 'react';
import { Copy, ExternalLink, Trash2, X } from 'lucide-react';
import type { Note, ShareResult } from '../types/memo';
import { api } from '../lib/api';

interface ShareModalProps {
  note: Note | null;
  onClose: () => void;
  onNotify: (msg: string, kind?: 'info' | 'error') => void;
}

const TTL_OPTIONS = [
  { label: '1 小时', value: 3600 },
  { label: '24 小时', value: 86400 },
  { label: '7 天', value: 604800 },
  { label: '永久有效', value: 0 },
];

export const ShareModal: React.FC<ShareModalProps> = ({ note, onClose, onNotify }) => {
  const [share, setShare] = useState<ShareResult | null>(null);
  const [ttl, setTtl] = useState<number>(3600);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!note) {
      setShare(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    api
      .shareNote(note.id, { expirationTtl: 3600 })
      .then((res) => {
        if (!cancelled) setShare(res);
      })
      .catch((err) => {
        if (!cancelled) {
          onNotify(err instanceof Error ? err.message : '生成分享链接失败', 'error');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [note, onNotify]);

  useEffect(() => {
    if (!note) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [note, onClose]);

  if (!note) return null;

  const handleUpdateTtl = async (nextTtl: number) => {
    setTtl(nextTtl);
    if (!share) return;
    try {
      await api.shareNote(note.id, { publicId: share.publicId, expirationTtl: nextTtl });
      onNotify('分享有效期已更新');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '更新有效期失败', 'error');
    }
  };

  const handleRevoke = async () => {
    try {
      await api.unshareNote(note.id);
      onNotify('已取消分享链接');
      onClose();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '撤销失败', 'error');
    }
  };

  const copyText = async (val: string, label: string) => {
    try {
      await navigator.clipboard.writeText(val);
      onNotify(`已复制${label}`);
    } catch {
      onNotify('复制失败', 'error');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">分享笔记 #{note.id}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          {loading || !share ? (
            <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>正在生成公开链接...</div>
          ) : (
            <>
              <div className="field" style={{ marginBottom: 0 }}>
                <label>公开阅读链接</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input type="text" readOnly className="input mono" value={share.displayUrl} style={{ fontSize: 12.5 }} />
                  <button
                    type="button"
                    className="btn"
                    onClick={() => void copyText(share.displayUrl, '分享链接')}
                  >
                    <Copy size={14} /> 复制
                  </button>
                  <a href={share.displayUrl} target="_blank" rel="noopener noreferrer" className="btn">
                    <ExternalLink size={14} />
                  </a>
                </div>
              </div>

              <div className="field" style={{ marginBottom: 0 }}>
                <label>纯文本 Raw 链接</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input type="text" readOnly className="input mono" value={share.rawUrl} style={{ fontSize: 12.5 }} />
                  <button
                    type="button"
                    className="btn"
                    onClick={() => void copyText(share.rawUrl, 'Raw 链接')}
                  >
                    <Copy size={14} /> 复制
                  </button>
                </div>
              </div>

              <div className="field" style={{ marginBottom: 0 }}>
                <label>调整链接有效期</label>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {TTL_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`btn ${ttl === opt.value ? 'btn-primary' : ''}`}
                      onClick={() => void handleUpdateTtl(opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
          <button type="button" className="btn btn-danger" onClick={() => void handleRevoke()}>
            <Trash2 size={14} /> 撤销分享
          </button>
          <button type="button" className="btn" onClick={onClose}>
            完成
          </button>
        </div>
      </div>
    </div>
  );
};
