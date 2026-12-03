import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Edit3,
  FilePlus,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  Menu,
  Moon,
  Save,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type { DocsNode } from '../types/memo';
import { api, UnauthorizedError } from '../lib/api';
import {
  applyTheme,
  cycleThemePreference,
  getThemePreference,
  resolveTheme,
  type ResolvedTheme,
  type ThemePreference,
} from '../lib/theme';
import { LoginView } from '../components/LoginView';
import { MarkdownBody } from '../components/MarkdownBody';
import { ToastStack, type ToastItem } from '../components/Toast';

export const DocsApp: React.FC = () => {
  const [authState, setAuthState] = useState<'checking' | 'authed' | 'unauthed'>('checking');
  const [tree, setTree] = useState<DocsNode[]>([]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [selectedNode, setSelectedNode] = useState<DocsNode | null>(null);
  const [content, setContent] = useState('');
  const [savedContent, setSavedContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [paneMode, setPaneMode] = useState<'split' | 'edit' | 'preview'>('split');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [themePref, setThemePref] = useState<ThemePreference>(() => getThemePreference());
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveTheme(getThemePreference())
  );
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastSeq = useRef(1);

  const notify = useCallback((message: string, kind: 'info' | 'error' = 'info') => {
    const id = toastSeq.current++;
    setToasts((prev) => [...prev, { id, message, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2400);
  }, []);

  const loadTree = useCallback(async () => {
    try {
      const data = await api.getDocsTree();
      setTree(data);
      setAuthState('authed');
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        setAuthState('unauthed');
        return;
      }
      notify(err instanceof Error ? err.message : '加载文档树失败', 'error');
    }
  }, [notify]);

  useEffect(() => {
    void loadTree();
  }, [loadTree]);

  const isDirty = selectedNode?.type === 'file' && content !== savedContent;

  const handleSave = useCallback(async () => {
    if (!selectedNode || selectedNode.type !== 'file') return;
    setSaving(true);
    try {
      await api.updateDocsNode(selectedNode.id, content);
      setSavedContent(content);
      notify('文档已保存');
    } catch (err) {
      notify(err instanceof Error ? err.message : '保存失败', 'error');
    } finally {
      setSaving(false);
    }
  }, [selectedNode, content, notify]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSave();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSave]);

  const handleOpenFile = async (node: DocsNode) => {
    if (isDirty && !window.confirm('当前文档有未保存修改，确定切换吗？')) return;
    try {
      const full = await api.getDocsNode(node.id);
      setSelectedNode(full);
      setContent(full.content || '');
      setSavedContent(full.content || '');
      setSidebarOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : '读取文档失败', 'error');
    }
  };

  const handleCreate = async (type: 'file' | 'folder', parentId: string | null) => {
    const title = window.prompt(type === 'folder' ? '输入文件夹名称' : '输入文档名称');
    if (!title || !title.trim()) return;
    try {
      const created = await api.createDocsNode({ type, title: title.trim(), parent_id: parentId });
      if (parentId) setExpanded((prev) => ({ ...prev, [parentId]: true }));
      await loadTree();
      if (created.type === 'file') {
        setSelectedNode(created);
        setContent(created.content || '');
        setSavedContent(created.content || '');
      }
      notify(`已创建${type === 'folder' ? '文件夹' : '文档'}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : '创建失败', 'error');
    }
  };

  const handleRename = async (node: DocsNode) => {
    const title = window.prompt('输入新名称', node.title);
    if (!title || !title.trim() || title.trim() === node.title) return;
    try {
      await api.renameDocsNode(node.id, title.trim());
      await loadTree();
      if (selectedNode?.id === node.id) {
        setSelectedNode({ ...selectedNode, title: title.trim() });
      }
      notify('已重命名');
    } catch (err) {
      notify(err instanceof Error ? err.message : '重命名失败', 'error');
    }
  };

  const handleDelete = async (node: DocsNode) => {
    const msg =
      node.type === 'folder'
        ? `确定删除文件夹「${node.title}」及其全部子文档吗？`
        : `确定删除文档「${node.title}」吗？`;
    if (!window.confirm(msg)) return;
    try {
      await api.deleteDocsNode(node.id);
      if (selectedNode?.id === node.id) {
        setSelectedNode(null);
        setContent('');
        setSavedContent('');
      }
      await loadTree();
      notify('已删除');
    } catch (err) {
      notify(err instanceof Error ? err.message : '删除失败', 'error');
    }
  };

  const handleToggleTheme = () => {
    const next = cycleThemePreference(themePref);
    setThemePref(next);
    setResolvedTheme(applyTheme(next));
  };

  if (authState === 'checking') {
    return (
      <div className="auth-screen">
        <div className="mono" style={{ color: 'var(--text-muted)', fontSize: 13 }}>
          正在加载长文档知识库...
        </div>
      </div>
    );
  }

  if (authState === 'unauthed') {
    return (
      <>
        <LoginView title="Docs · 长文档知识库" onSuccess={() => void loadTree()} />
        <ToastStack toasts={toasts} />
      </>
    );
  }

  const renderTree = (nodes: DocsNode[], depth = 0): React.ReactNode => {
    return nodes.map((node) => {
      const isFolder = node.type === 'folder';
      const isOpen = Boolean(expanded[node.id]);
      const isActive = selectedNode?.id === node.id;
      return (
        <div key={node.id}>
          <div
            className={`tree-row ${isActive ? 'active' : ''}`}
            style={{ paddingLeft: 10 + depth * 14 }}
            onClick={() => {
              if (isFolder) {
                setExpanded((prev) => ({ ...prev, [node.id]: !prev[node.id] }));
              } else {
                void handleOpenFile(node);
              }
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
              {isFolder ? (
                <>
                  {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                  {isOpen ? <FolderOpen size={14} /> : <Folder size={14} />}
                </>
              ) : (
                <FileText size={14} style={{ marginLeft: 15 }} />
              )}
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {node.title}
              </span>
            </span>

            <span className="tree-row-actions" onClick={(e) => e.stopPropagation()}>
              {isFolder && (
                <>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 22, height: 22 }}
                    title="新建子文档"
                    onClick={() => void handleCreate('file', node.id)}
                  >
                    <FilePlus size={12} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 22, height: 22 }}
                    title="新建子文件夹"
                    onClick={() => void handleCreate('folder', node.id)}
                  >
                    <FolderPlus size={12} />
                  </button>
                </>
              )}
              <button
                type="button"
                className="icon-btn"
                style={{ width: 22, height: 22 }}
                title="重命名"
                onClick={() => void handleRename(node)}
              >
                <Edit3 size={12} />
              </button>
              <button
                type="button"
                className="icon-btn danger"
                style={{ width: 22, height: 22 }}
                title="删除"
                onClick={() => void handleDelete(node)}
              >
                <Trash2 size={12} />
              </button>
            </span>
          </div>
          {isFolder && isOpen && node.children && node.children.length > 0 && (
            <div>{renderTree(node.children, depth + 1)}</div>
          )}
        </div>
      );
    });
  };

  return (
    <>
      <div className="ambient-backdrop" aria-hidden="true" />
      <div className="docs-shell">
      <div className={`drawer-scrim ${sidebarOpen ? 'open' : ''}`} onClick={() => setSidebarOpen(false)} />
      <aside className={`docs-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header" style={{ borderBottom: '1px solid var(--border-hairline)', paddingBottom: 12 }}>
          <a href="/" className="btn btn-ghost" style={{ padding: '0 6px', height: 28 }}>
            <ArrowLeft size={14} />
            <span>返回速记</span>
          </a>
          <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <button
              type="button"
              className="icon-btn"
              title="新建根文档"
              onClick={() => void handleCreate('file', null)}
            >
              <FilePlus size={15} />
            </button>
            <button
              type="button"
              className="icon-btn"
              title="新建根文件夹"
              onClick={() => void handleCreate('folder', null)}
            >
              <FolderPlus size={15} />
            </button>
            {sidebarOpen && (
              <button type="button" className="icon-btn" onClick={() => setSidebarOpen(false)}>
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '8px 6px' }}>
          {tree.length === 0 ? (
            <div style={{ padding: 16, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12.5 }}>
              暂无长文档，点击右上角图标新建
            </div>
          ) : (
            renderTree(tree)
          )}
        </div>
      </aside>

      <div className="docs-main">
        <header className="docs-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="打开文档目录"
            >
              <Menu size={16} />
            </button>
            <span style={{ fontWeight: 600, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {selectedNode ? selectedNode.title : '长文档知识库'}
            </span>
            {isDirty && (
              <span className="mono" style={{ fontSize: 11.5, color: 'var(--warning)' }}>
                · 未保存
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {selectedNode && (
              <>
                <div className="segmented">
                  {(
                    [
                      { id: 'edit', label: '编辑' },
                      { id: 'split', label: '双栏' },
                      { id: 'preview', label: '阅读' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className={paneMode === m.id ? 'active' : ''}
                      onClick={() => setPaneMode(m.id)}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!isDirty || saving}
                  onClick={() => void handleSave()}
                >
                  <Save size={14} />
                  <span>{saving ? '保存中' : '保存'}</span>
                </button>
              </>
            )}
            <button type="button" className="icon-btn" onClick={handleToggleTheme} aria-label="切换主题">
              {resolvedTheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
          </div>
        </header>

        {!selectedNode ? (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
            <div className="empty-state" style={{ maxWidth: 420, width: '100%' }}>
              <p>从左侧选择一篇文档开始编辑，或点击上方按钮创建新文档。</p>
            </div>
          </div>
        ) : (
          <div className={`docs-panes ${paneMode !== 'split' ? 'single' : ''}`}>
            {paneMode !== 'preview' && (
              <textarea
                className="docs-editor"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="在此撰写 Markdown 长文档（⌘/Ctrl + S 保存）..."
              />
            )}
            {paneMode !== 'edit' && (
              <div className="docs-preview">
                <MarkdownBody content={content} onCopySuccess={() => notify('代码已复制')} />
              </div>
            )}
          </div>
        )}
      </div>

      <ToastStack toasts={toasts} />
      </div>
    </>
  );
};
