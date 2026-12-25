import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Bot,
  Copy,
  DatabaseBackup,
  FileArchive,
  KeyRound,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { UserSettings } from '../types/memo';
import { api } from '../lib/api';
import { buildZipBlob, sanitizeFilename, triggerDownloadBlob } from '../lib/exportUtils';
import {
  ATMOSPHERE_OPTIONS,
  DENSITY_OPTIONS,
  type AtmosphereId,
  type DensityMode,
  type FontStyle,
} from '../lib/theme';

interface SettingsModalProps {
  open: boolean;
  settings: UserSettings | null;
  atmosphere: AtmosphereId;
  density: DensityMode;
  fontStyle?: FontStyle;
  onChangeAtmosphere: (id: AtmosphereId) => void;
  onChangeDensity: (mode: DensityMode) => void;
  onChangeFontStyle?: (font: FontStyle) => void;
  onBackupImported?: () => void;
  onSave: (next: UserSettings) => Promise<void>;
  onClose: () => void;
  onNotify?: (msg: string, kind?: 'info' | 'error') => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  atmosphere,
  density,
  onChangeAtmosphere,
  onChangeDensity,
  onBackupImported,
  onSave,
  onClose,
  onNotify,
}) => {
  const [draft, setDraft] = useState<UserSettings | null>(settings);
  const [saving, setSaving] = useState(false);

  const [mcpToken, setMcpToken] = useState<string | null>(null);
  const [mcpEndpoint, setMcpEndpoint] = useState<string>(() =>
    typeof window !== 'undefined' ? `${window.location.origin}/mcp` : 'https://memos.220779.xyz/mcp'
  );
  const [mcpLoading, setMcpLoading] = useState(false);
  const [exporting, setExporting] = useState<'json' | 'zip' | null>(null);
  const [importing, setImporting] = useState(false);
  const [revokingSessions, setRevokingSessions] = useState(false);

  const bookmarkletRef = useRef<HTMLAnchorElement>(null);
  const importFileRef = useRef<HTMLInputElement>(null);

  const originUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://memos.220779.xyz';

  const bookmarkletCode = useMemo(() => {
    return `javascript:(function(){var u=encodeURIComponent(location.href),t=encodeURIComponent(document.title),s=encodeURIComponent((window.getSelection?window.getSelection().toString():'').slice(0,1800));window.open('${originUrl}/?clip=1&url='+u+'&title='+t+'&text='+s,'_blank','width=660,height=600,noopener');})();`;
  }, [originUrl]);

  useEffect(() => {
    setDraft(settings);
  }, [settings, open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setMcpLoading(true);
    api
      .getMcpToken()
      .then((res) => {
        if (cancelled) return;
        setMcpToken(res.token);
        if (res.endpoint) setMcpEndpoint(res.endpoint);
      })
      .catch(() => {
        // Ignore if mocked or offline
      })
      .finally(() => {
        if (!cancelled) setMcpLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (open && bookmarkletRef.current) {
      bookmarkletRef.current.setAttribute('href', bookmarkletCode);
    }
  }, [open, bookmarkletCode]);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [open, onClose]);

  const mcpClientConfig = useMemo(() => {
    const tokenVal = mcpToken || '<请先点击上方生成令牌>';
    return JSON.stringify(
      {
        mcpServers: {
          memos: {
            url: mcpEndpoint,
            headers: {
              Authorization: `Bearer ${tokenVal}`,
            },
          },
        },
      },
      null,
      2
    );
  }, [mcpEndpoint, mcpToken]);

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

  const handleGenerateMcpToken = async () => {
    setMcpLoading(true);
    try {
      const res = await api.generateMcpToken();
      setMcpToken(res.token);
      if (res.endpoint) setMcpEndpoint(res.endpoint);
      onNotify?.('已生成全新 Remote MCP 访问令牌');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : '生成令牌失败', 'error');
    } finally {
      setMcpLoading(false);
    }
  };

  const handleRevokeMcpToken = async () => {
    setMcpLoading(true);
    try {
      await api.revokeMcpToken();
      setMcpToken(null);
      onNotify?.('MCP 访问令牌已吊销');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : '吊销失败', 'error');
    } finally {
      setMcpLoading(false);
    }
  };

  const handleCopyText = async (val: string, label: string) => {
    try {
      await navigator.clipboard.writeText(val);
      onNotify?.(`已复制${label}`);
    } catch {
      onNotify?.('复制失败', 'error');
    }
  };

  const handleRevokeOtherDevices = async () => {
    setRevokingSessions(true);
    try {
      const res = await api.revokeAllSessions();
      onNotify?.(
        res.revokedCount > 0
          ? `已强制踢出 ${res.revokedCount} 台其他已登录设备，当前浏览器保持在线`
          : '已刷新全局会话密钥，所有旧登录凭证已失效'
      );
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : '注销会话失败', 'error');
    } finally {
      setRevokingSessions(false);
    }
  };

  const handleExportJson = async () => {
    setExporting('json');
    try {
      const data = await api.exportBackup();
      const dateStr = new Date().toISOString().slice(0, 10);
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      triggerDownloadBlob(blob, `memos-backup-${dateStr}.json`);
      onNotify?.(`已导出 ${data.notes.length} 条笔记与 ${data.docs.length} 篇长文档`);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : '导出备份失败', 'error');
    } finally {
      setExporting(null);
    }
  };

  const handleExportMarkdownZip = async () => {
    setExporting('zip');
    try {
      const data = await api.exportBackup();
      const dateStr = new Date().toISOString().slice(0, 10);
      const entries: Array<{ name: string; content: string }> = [];

      entries.push({
        name: 'backup-full.json',
        content: JSON.stringify(data, null, 2),
      });

      for (const note of data.notes) {
        const firstLine = note.content.split('\n').find((l) => l.trim()) || `memo-${note.id}`;
        const slug = sanitizeFilename(firstLine, `memo-${note.id}`);
        const day = new Date(note.created_at).toISOString().slice(0, 10);
        const statusFlags = [
          note.is_pinned ? 'pinned: true' : '',
          note.is_favorited ? 'favorited: true' : '',
          note.is_archived ? 'archived: true' : '',
        ]
          .filter(Boolean)
          .join('\n');
        const frontmatter = `---\nid: ${note.id}\ncreated_at: ${new Date(
          note.created_at
        ).toISOString()}\nupdated_at: ${new Date(note.updated_at).toISOString()}\n${
          statusFlags ? `${statusFlags}\n` : ''
        }---\n\n`;
        entries.push({
          name: `notes/${day}-${note.id}-${slug}.md`,
          content: frontmatter + note.content,
        });
      }

      for (const doc of data.docs) {
        if (doc.type === 'file' && doc.content != null) {
          const docSlug = sanitizeFilename(doc.title, doc.id);
          entries.push({
            name: `docs/${docSlug}-${doc.id.slice(0, 6)}.md`,
            content: `# ${doc.title}\n\n${doc.content}`,
          });
        }
      }

      const zipBlob = buildZipBlob(entries);
      triggerDownloadBlob(zipBlob, `memos-markdown-${dateStr}.zip`);
      onNotify?.(`已打包导出 ${data.notes.length} 篇 Markdown 与完整备份`);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : '打包导出失败', 'error');
    } finally {
      setExporting(null);
    }
  };

  const handleImportBackupFile = async (file: File) => {
    setImporting(true);
    try {
      const text = await file.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new Error('请选择有效的 memos-backup-*.json 备份文件');
      }
      const res = await api.importBackup(parsed);
      onBackupImported?.();
      onNotify?.(
        `恢复完成：新增 ${res.importedNotes} 条笔记、${res.importedDocs} 篇长文档（自动跳过 ${res.skippedNotes} 条重复项）`
      );
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : '导入恢复失败', 'error');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">偏好设置与安全中心</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="field" style={{ marginBottom: 0 }}>
            <label>画廊主题与明暗</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {ATMOSPHERE_OPTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`btn ${atmosphere === item.id ? 'btn-primary' : ''}`}
                  onClick={() => onChangeAtmosphere(item.id)}
                >
                  <span
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: 99,
                      background: item.swatch,
                      border: '1px solid rgba(128,128,128,0.35)',
                    }}
                  />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="field" style={{ marginBottom: 0 }}>
            <label>画廊排版密度（全站字体已统一为微软雅黑）</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {DENSITY_OPTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`btn ${density === item.id ? 'btn-primary' : ''}`}
                  onClick={() => onChangeDensity(item.id)}
                  title={item.desc}
                >
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="field" style={{ marginBottom: 0 }}>
            <label>工作区模块</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {(
                [
                  ['showTags', '显示标签目录'],
                  ['showFavorites', '启用珍藏夹'],
                  ['showArchive', '启用归档箱'],
                  ['showDocs', '显示长文档知识库入口'],
                  ['enablePinning', '启用笔记置顶'],
                  ['enableSharing', '启用公开分享'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: 14,
                    color: 'var(--ink-primary)',
                    cursor: 'pointer',
                  }}
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(draft[key])}
                    onChange={() => toggle(key)}
                    style={{ accentColor: 'var(--accent)', width: 15, height: 15 }}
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
                className="input"
                value={draft.imgurClientId || ''}
                onChange={(e) => setDraft({ ...draft, imgurClientId: e.target.value })}
                placeholder="输入 Imgur Client ID"
              />
            </div>
          )}

          <div className="settings-tool-box">
            <div className="settings-tool-head">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                <ShieldCheck size={15} />
                <span>账户与会话安全</span>
              </span>
            </div>
            <p className="settings-tool-desc">
              登录防爆破限流已激活（连续输错 5 次自动锁定 10 分钟）。改密或更换设备后，可一键吊销其他设备上的 30 天免登录凭证。
            </p>
            <div className="settings-tool-actions">
              <button
                type="button"
                className="btn"
                disabled={revokingSessions}
                onClick={() => void handleRevokeOtherDevices()}
              >
                <LogOut size={13} />
                <span>{revokingSessions ? '正在注销…' : '注销所有其他已登录设备'}</span>
              </button>
            </div>
          </div>

          <div className="settings-tool-box">
            <div className="settings-tool-head">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                <Bot size={15} />
                <span>AI Remote MCP（云端外挂记忆库）</span>
              </span>
            </div>
            <p className="settings-tool-desc">
              让本机 Antigravity、Codex、Claude Code 或 WorkBuddy 直接检索和读写云端 Memos（加密保险箱笔记自动防覆盖）。
            </p>
            <div className="settings-tool-actions">
              <button
                type="button"
                className="btn"
                disabled={mcpLoading}
                onClick={() => void handleGenerateMcpToken()}
              >
                {mcpToken ? <RefreshCw size={13} /> : <KeyRound size={13} />}
                <span>{mcpToken ? '轮换令牌' : '生成访问令牌'}</span>
              </button>
              {mcpToken && (
                <>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => void handleCopyText(mcpClientConfig, ' MCP 客户端配置')}
                  >
                    <Copy size={13} />
                    <span>复制 MCP 配置 JSON</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    disabled={mcpLoading}
                    onClick={() => void handleRevokeMcpToken()}
                  >
                    <Trash2 size={13} />
                    <span>吊销</span>
                  </button>
                </>
              )}
            </div>
            {mcpToken && <pre className="settings-code-preview">{mcpClientConfig}</pre>}
          </div>

          <div className="settings-tool-box">
            <div className="settings-tool-head">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                <BookmarkPlus size={15} />
                <span>浏览器一键剪藏（Bookmarklet）</span>
              </span>
            </div>
            <p className="settings-tool-desc">
              将下方按钮直接拖到浏览器书签栏；逛网页时点一下，即可把标题、网址和划选内容快速存入 Memos。
            </p>
            <div className="settings-tool-actions">
              <a
                ref={bookmarkletRef}
                className="btn btn-primary"
                onClick={(e) => {
                  e.preventDefault();
                  onNotify?.('请将此按钮拖拽到浏览器书签栏，或点击右侧复制代码');
                }}
              >
                <BookmarkPlus size={13} />
                <span>剪藏到 Memos</span>
              </a>
              <button
                type="button"
                className="btn"
                onClick={() => void handleCopyText(bookmarkletCode, '剪藏书签脚本')}
              >
                <Copy size={13} />
                <span>复制书签脚本</span>
              </button>
            </div>
          </div>

          <div className="settings-tool-box">
            <div className="settings-tool-head">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                <DatabaseBackup size={15} />
                <span>全量数据备份与一键恢复</span>
              </span>
            </div>
            <p className="settings-tool-desc">
              支持导出完整 JSON 或 Markdown 压缩包，也可随时选回 JSON 备份文件自动去重合并恢复。
            </p>
            <div className="settings-tool-actions">
              <button
                type="button"
                className="btn"
                disabled={exporting !== null || importing}
                onClick={() => void handleExportJson()}
              >
                <DatabaseBackup size={13} />
                <span>{exporting === 'json' ? '导出中…' : '导出完整 JSON'}</span>
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={exporting !== null || importing}
                onClick={() => void handleExportMarkdownZip()}
              >
                <FileArchive size={13} />
                <span>{exporting === 'zip' ? '打包中…' : '导出 Markdown (.zip)'}</span>
              </button>
              <button
                type="button"
                className="btn"
                disabled={importing || exporting !== null}
                onClick={() => importFileRef.current?.click()}
              >
                <Upload size={13} />
                <span>{importing ? '导入恢复中…' : '导入 JSON 恢复'}</span>
              </button>
              <input
                ref={importFileRef}
                type="file"
                accept=".json,application/json"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleImportBackupFile(f);
                  e.target.value = '';
                }}
              />
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            取消
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={saving}
            onClick={() => void handleSave()}
          >
            {saving ? '保存中…' : '保存设置'}
          </button>
        </div>
      </div>
    </div>
  );
};
