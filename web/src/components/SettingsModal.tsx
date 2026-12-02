import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { UserSettings } from '../types/memo';
import {
  FONT_OPTIONS,
  PALETTE_OPTIONS,
  type FontStyle,
  type PaletteId,
  type ThemePreference,
} from '../lib/theme';

interface SettingsModalProps {
  open: boolean;
  settings: UserSettings | null;
  themePref: ThemePreference;
  palette: PaletteId;
  fontStyle: FontStyle;
  onChangeThemePref: (pref: ThemePreference) => void;
  onChangePalette: (palette: PaletteId) => void;
  onChangeFontStyle: (font: FontStyle) => void;
  onSave: (next: UserSettings) => Promise<void>;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  themePref,
  palette,
  fontStyle,
  onChangeThemePref,
  onChangePalette,
  onChangeFontStyle,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<UserSettings | null>(settings);
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    setDraft(settings);
  }, [settings, open]);

  if (!open || !draft) return null;

  const toggle = (key: keyof UserSettings) => {
    setDraft((prev) => (prev ? { ...prev, [key]: !prev[key] } : prev));
  };

  const handleSave = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      await onSave(draft);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">外观与偏好设置</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="field" style={{ marginBottom: 0 }}>
            <label>明暗模式</label>
            <div style={{ display: 'flex', gap: 6 }}>
              {(
                [
                  { id: 'system', label: '跟随系统' },
                  { id: 'light', label: '浅色' },
                  { id: 'dark', label: '深色' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`btn ${themePref === item.id ? 'btn-primary' : ''}`}
                  onClick={() => onChangeThemePref(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="field" style={{ marginBottom: 0 }}>
            <label>主题配色</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {PALETTE_OPTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`btn ${palette === item.id ? 'btn-primary' : ''}`}
                  onClick={() => onChangePalette(item.id)}
                >
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 99,
                      background: item.swatch,
                      display: 'inline-block',
                    }}
                  />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="field" style={{ marginBottom: 0 }}>
            <label>阅读字体</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {FONT_OPTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`btn ${fontStyle === item.id ? 'btn-primary' : ''}`}
                  onClick={() => onChangeFontStyle(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="field" style={{ marginBottom: 0 }}>
            <label>工作区模块</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {(
                [
                  ['showHeatmap', '显示记录热力图'],
                  ['showTags', '显示标签列表'],
                  ['showFavorites', '启用收藏夹'],
                  ['showArchive', '启用归档箱'],
                  ['showDocs', '显示长文档知识库入口'],
                  ['enablePinning', '启用笔记置顶'],
                  ['enableSharing', '启用公开分享'],
                  ['enableContentTruncation', '长笔记自动折叠预览'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: 13.5,
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                  }}
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(draft[key])}
                    onChange={() => toggle(key)}
                    style={{ accentColor: 'var(--accent)', width: 16, height: 16 }}
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="field" style={{ marginBottom: 0 }}>
            <label>图片上传目标</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`btn ${draft.imageUploadDestination !== 'imgur' ? 'btn-primary' : ''}`}
                onClick={() => setDraft({ ...draft, imageUploadDestination: 'local' })}
              >
                Cloudflare R2（推荐）
              </button>
              <button
                type="button"
                className={`btn ${draft.imageUploadDestination === 'imgur' ? 'btn-primary' : ''}`}
                onClick={() => setDraft({ ...draft, imageUploadDestination: 'imgur' })}
              >
                Imgur 图床
              </button>
            </div>
          </div>

          {draft.imageUploadDestination === 'imgur' && (
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="imgur-cid">Imgur Client ID</label>
              <input
                id="imgur-cid"
                type="text"
                className="input mono"
                value={draft.imgurClientId || ''}
                onChange={(e) => setDraft({ ...draft, imgurClientId: e.target.value })}
                placeholder="输入 Imgur Client ID"
              />
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            取消
          </button>
          <button type="button" className="btn btn-primary" disabled={saving} onClick={() => void handleSave()}>
            {saving ? '保存中...' : '保存设置'}
          </button>
        </div>
      </div>
    </div>
  );
};
