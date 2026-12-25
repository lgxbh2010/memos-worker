import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Copy,
  Edit3,
  FileDown,
  FilePlus,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  ImagePlus,
  ListTree,
  Loader2,
  Menu,
  Moon,
  Save,
  Search,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type { DocsNode } from '../types/memo';
import { api, UnauthorizedError } from '../lib/api';
import {
  copyRichHtmlFromElement,
  extractHeadings,
  sanitizeFilename,
  triggerDownloadBlob,
} from '../lib/exportUtils';
import {
  ATMOSPHERE_OPTIONS,
  applyAtmosphere,
  getAtmosphere,
  getLastLightAtmosphere,
  type AtmosphereId,
  type ResolvedTheme,
} from '../lib/theme';
import { Lightbox } from '../components/Lightbox';
import { LoginView } from '../components/LoginView';
import { MarkdownBody } from '../components/MarkdownBody';
import { ToastStack, type ToastItem } from '../components/Toast';

type DocsDialogState =
  | { kind: 'create'; nodeType: 'file' | 'folder'; parentId: string | null }
  | { kind: 'rename'; node: DocsNode }
  | { kind: 'delete'; node: DocsNode }
  | { kind: 'discard'; targetNode: DocsNode };

function filterDocsTree(nodes: DocsNode[], q: string): DocsNode[] {
  if (!q) return nodes;
  const lower = q.toLowerCase();
  const out: DocsNode[] = [];
  for (const node of nodes) {
    const selfHit = node.title.toLowerCase().includes(lower);
    const childMatches = node.children ? filterDocsTree(node.children, q) : [];
    if (selfHit || childMatches.length > 0) {
      out.push({
        ...node,
        children: childMatches.length > 0 ? childMatches : node.children,
      });
    }
  }
  return out;
}

export const DocsApp: React.FC = () => {
  const [authState, setAuthState] = useState<'checking' | 'authed' | 'unauthed'>('checking');
  const [tree, setTree] = useState<DocsNode[]>([]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [treeQuery, setTreeQuery] = useState('');
  const [selectedNode, setSelectedNode] = useState<DocsNode | null>(null);
  const [content, setContent] = useState('');
  const [savedContent, setSavedContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [paneMode, setPaneMode] = useState<'split' | 'edit' | 'preview'>('split');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [tocOpen, setTocOpen] = useState(false);

  const [dialog, setDialog] = useState<DocsDialogState | null>(null);
  const [dialogInput, setDialogInput] = useState('');
  const [dialogBusy, setDialogBusy] = useState(false);

  const [atmosphere, setAtmosphere] = useState<AtmosphereId>(() => getAtmosphere());
  const resolvedTheme: ResolvedTheme = atmosphere === 'midnight' ? 'dark' : 'light';
  const [lightbox, setLightbox] = useState<{ images: string[]; index: number } | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const editorRef = useRef<HTMLTextAreaElement>(null);
  const previewWrapRef = useRef<HTMLDivElement>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);
  const dialogInputRef = useRef<HTMLInputElement>(null);
  const toastSeq = useRef(1);

  const notify = useCallback((message: string, kind: 'info' | 'error' = 'info') => {
    const id = toastSeq.current++;
    setToasts((prev) => [...prev, { id, message, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2500);
  }, []);

  const loadTree = useCallback(async () => {
    try {
      const data = await api.getDocsTree();
      setTree(data);
      setAuthState('authed');
      return data;
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        setAuthState('unauthed');
        return [];
      }
      notify(err instanceof Error ? err.message : '加载文档树失败', 'error');
      return [];
    }
  }, [notify]);

  const openNodeDirect = useCallback(
    async (nodeId: string) => {
      try {
        const full = await api.getDocsNode(nodeId);
        setSelectedNode(full);
        setContent(full.content || '');
        setSavedContent(full.content || '');
        setSidebarOpen(false);
      } catch (err) {
        notify(err instanceof Error ? err.message : '读取文档失败', 'error');
      }
    },
    [notify]
  );

  useEffect(() => {
    void loadTree().then((loaded) => {
      const params = new URLSearchParams(window.location.search);
      const docId = params.get('id');
      if (docId && loaded.length > 0) {
        void openNodeDirect(docId);
      }
    });
  }, [loadTree, openNodeDirect]);

  useEffect(() => {
    if (dialog && (dialog.kind === 'create' || dialog.kind === 'rename')) {
      window.setTimeout(() => {
        dialogInputRef.current?.focus();
        dialogInputRef.current?.select();
      }, 20);
    }
  }, [dialog]);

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
      if (e.key === 'Escape' && dialog) {
        setDialog(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSave, dialog]);

  const handleRequestOpenFile = (node: DocsNode) => {
    if (isDirty) {
      setDialog({ kind: 'discard', targetNode: node });
      return;
    }
    void openNodeDirect(node.id);
  };

  const openCreateDialog = (nodeType: 'file' | 'folder', parentId: string | null) => {
    setDialogInput('');
    setDialog({ kind: 'create', nodeType, parentId });
  };

  const openRenameDialog = (node: DocsNode) => {
    setDialogInput(node.title);
    setDialog({ kind: 'rename', node });
  };

  const openDeleteDialog = (node: DocsNode) => {
    setDialog({ kind: 'delete', node });
  };

  const handleConfirmDialog = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!dialog || dialogBusy) return;

    if (dialog.kind === 'discard') {
      const target = dialog.targetNode;
      setDialog(null);
      await openNodeDirect(target.id);
      return;
    }

    setDialogBusy(true);
    try {
      if (dialog.kind === 'create') {
        const title = dialogInput.trim();
        if (!title) {
          notify('请输入名称', 'error');
          setDialogBusy(false);
          return;
        }
        const created = await api.createDocsNode({
          type: dialog.nodeType,
          title,
          parent_id: dialog.parentId,
        });
        if (dialog.parentId) {
          setExpanded((prev) => ({ ...prev, [dialog.parentId!]: true }));
        }
        await loadTree();
        if (created.type === 'file') {
          setSelectedNode(created);
          setContent(created.content || '');
          setSavedContent(created.content || '');
        }
        setDialog(null);
        notify(`已创建${dialog.nodeType === 'folder' ? '文件夹' : '文档'}`);
      } else if (dialog.kind === 'rename') {
        const title = dialogInput.trim();
        if (!title || title === dialog.node.title) {
          setDialog(null);
          setDialogBusy(false);
          return;
        }
        await api.renameDocsNode(dialog.node.id, title);
        await loadTree();
        if (selectedNode?.id === dialog.node.id) {
          setSelectedNode({ ...selectedNode, title });
        }
        setDialog(null);
        notify('已重命名');
      } else if (dialog.kind === 'delete') {
        const target = dialog.node;
        await api.deleteDocsNode(target.id);
        if (selectedNode?.id === target.id) {
          setSelectedNode(null);
          setContent('');
          setSavedContent('');
        }
        await loadTree();
        setDialog(null);
        notify('已删除');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : '操作失败', 'error');
    } finally {
      setDialogBusy(false);
    }
  };

  const insertImageAtCursor = (md: string) => {
    const el = editorRef.current;
    if (!el) {
      setContent((prev) => `${prev}\n${md}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const next = content.slice(0, start) + md + content.slice(end);
    setContent(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const pos = start + md.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const uploadDocImage = async (file: File) => {
    setUploadingImg(true);
    try {
      const res = await api.uploadImage(file);
      insertImageAtCursor(`![${file.name || 'image'}](${res.url})\n`);
      notify('图片已上传并插入文档');
    } catch (err) {
      notify(err instanceof Error ? err.message : '图片上传失败', 'error');
    } finally {
      setUploadingImg(false);
    }
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const imgs: File[] = [];
    for (const item of Array.from(items)) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) imgs.push(f);
      }
    }
    if (imgs.length > 0) {
      e.preventDefault();
      for (const img of imgs) {
        await uploadDocImage(img);
      }
    }
  };

  const handleExportDocMd = () => {
    if (!selectedNode) return;
    const slug = sanitizeFilename(selectedNode.title, 'doc');
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    triggerDownloadBlob(blob, `${slug}.md`);
    notify('已导出 Markdown 文档');
  };

  const handleCopyDocRich = async () => {
    const mdRoot = previewWrapRef.current?.querySelector('.md-content') as HTMLElement | null;
    try {
      if (mdRoot) {
        const mode = await copyRichHtmlFromElement(mdRoot, content);
        notify(mode === 'rich' ? '已带排版复制（可粘贴至公众号/飞书）' : '已复制文档原文');
      } else {
        await navigator.clipboard.writeText(content);
        notify('已复制 Markdown 原文');
      }
    } catch {
      notify('复制失败', 'error');
    }
  };

  const handleSelectAtmosphere = (id: AtmosphereId) => {
    const res = applyAtmosphere(id);
    setAtmosphere(res.atmosphere);
  };

  const handleToggleTheme = () => {
    const next: AtmosphereId =
      atmosphere === 'midnight' ? getLastLightAtmosphere() : 'midnight';
    handleSelectAtmosphere(next);
  };

  const headings = useMemo(() => extractHeadings(content), [content]);
  const visibleTree = useMemo(() => filterDocsTree(tree, treeQuery.trim()), [tree, treeQuery]);

  const handleJumpDocHeading = (idx: number) => {
    const wrap = previewWrapRef.current;
    if (!wrap) return;
    const els = wrap.querySelectorAll('.md-content h1, .md-content h2, .md-content h3, .md-content h4');
    const target = els[idx] as HTMLElement | undefined;
    if (!target) return;
    const offset = target.getBoundingClientRect().top - wrap.getBoundingClientRect().top + wrap.scrollTop - 18;
    wrap.scrollTo({ top: Math.max(0, offset), behavior: 'smooth' });
  };

  if (authState === 'checking') {
    return (
      <div className="auth-screen">
        <div className="ambient-backdrop" aria-hidden="true" />
        <div style={{ position: 'relative', zIndex: 1, color: 'var(--ink-muted)', fontSize: 14 }}>
          正在载入长文档知识库…
        </div>
      </div>
    );
  }

  if (authState === 'unauthed') {
    return (
      <>
        <LoginView
          title="Memos"
          badge="长文档"
          subtitle="登录后管理结构化知识库与长篇文稿"
          onSuccess={() => void loadTree()}
        />
        <ToastStack toasts={toasts} />
      </>
    );
  }

  const renderTree = (nodes: DocsNode[], depth = 0): React.ReactNode => {
    return nodes.map((node) => {
      const isFolder = node.type === 'folder';
      const isOpen = treeQuery.trim() ? true : Boolean(expanded[node.id]);
      const isActive = selectedNode?.id === node.id;
      return (
        <div key={node.id}>
          <div
            className={`tree-row tree-row-v13 ${isActive ? 'active' : ''}`}
            style={{ paddingLeft: 10 + depth * 14 }}
            onClick={() => {
              if (isFolder) {
                setExpanded((prev) => ({ ...prev, [node.id]: !prev[node.id] }));
              } else {
                handleRequestOpenFile(node);
              }
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
              {isFolder ? (
                <>
                  {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  {isOpen ? <FolderOpen size={15} /> : <Folder size={15} />}
                </>
              ) : (
                <FileText size={14.5} style={{ marginLeft: 16, flexShrink: 0 }} />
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
                    className="icon-btn tree-action-btn"
                    title="新建子文档"
                    onClick={() => openCreateDialog('file', node.id)}
                  >
                    <FilePlus size={13.5} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn tree-action-btn"
                    title="新建子文件夹"
                    onClick={() => openCreateDialog('folder', node.id)}
                  >
                    <FolderPlus size={13.5} />
                  </button>
                </>
              )}
              <button
                type="button"
                className="icon-btn tree-action-btn"
                title="重命名"
                onClick={() => openRenameDialog(node)}
              >
                <Edit3 size={13.5} />
              </button>
              <button
                type="button"
                className="icon-btn danger tree-action-btn"
                title="删除"
                onClick={() => openDeleteDialog(node)}
              >
                <Trash2 size={13.5} />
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

  const wordCount = content.trim().length;
  const readMinutes = Math.max(1, Math.round(wordCount / 450));

  return (
    <>
      <div className="ambient-backdrop" aria-hidden="true" />
      <div className="docs-shell docs-shell-v13">
        <div
          className={`drawer-scrim ${sidebarOpen ? 'open' : ''}`}
          onClick={() => setSidebarOpen(false)}
        />
        <aside className={`docs-sidebar ${sidebarOpen ? 'open' : ''}`}>
          <div className="docs-sidebar-top">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <a href="/" className="brand" style={{ fontSize: 18 }}>
                <span className="brand-mark" style={{ width: 26, height: 26, fontSize: 15 }}>
                  M
                </span>
                <span>Docs</span>
              </a>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <button
                  type="button"
                  className="icon-btn"
                  title="新建根文档"
                  onClick={() => openCreateDialog('file', null)}
                >
                  <FilePlus size={15.5} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title="新建根文件夹"
                  onClick={() => openCreateDialog('folder', null)}
                >
                  <FolderPlus size={15.5} />
                </button>
                {sidebarOpen && (
                  <button type="button" className="icon-btn" onClick={() => setSidebarOpen(false)}>
                    <X size={15.5} />
                  </button>
                )}
              </div>
            </div>

            <div className="docs-sidebar-nav-row">
              <a href="/" className="docs-back-link">
                <ArrowLeft size={13.5} />
                <span>返回书房画廊</span>
              </a>
            </div>

            <div className="docs-tree-search">
              <Search size={13.5} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
              <input
                type="text"
                value={treeQuery}
                onChange={(e) => setTreeQuery(e.target.value)}
                placeholder="筛选文档标题…"
              />
              {treeQuery && (
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 20, height: 20 }}
                  onClick={() => setTreeQuery('')}
                >
                  <X size={12.5} />
                </button>
              )}
            </div>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '10px 8px' }}>
            {visibleTree.length === 0 ? (
              <div style={{ padding: '24px 14px', textAlign: 'center', color: 'var(--ink-muted)', fontSize: 13 }}>
                {treeQuery ? '没有匹配的文档标题' : '暂无长文档，点击右上角图标新建'}
              </div>
            ) : (
              renderTree(visibleTree)
            )}
          </div>
        </aside>

        <div className="docs-main">
          <header className="docs-topbar docs-topbar-v13">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <button
                type="button"
                className="icon-btn docs-menu-trigger"
                onClick={() => setSidebarOpen(true)}
                aria-label="打开文档目录"
              >
                <Menu size={16.5} />
              </button>
              <span className="docs-doc-title">
                {selectedNode ? selectedNode.title : '长文档知识库'}
              </span>
              {selectedNode && (
                <span className="tabular docs-word-stat">
                  {wordCount} 字 · 约 {readMinutes} 分钟
                </span>
              )}
              {isDirty && <span className="docs-dirty-pill">未保存</span>}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {selectedNode && (
                <>
                  {paneMode !== 'preview' && (
                    <button
                      type="button"
                      className="icon-btn"
                      title="上传图片插入文档（支持直接粘贴截图）"
                      disabled={uploadingImg}
                      onClick={() => imgInputRef.current?.click()}
                    >
                      {uploadingImg ? <Loader2 size={15} /> : <ImagePlus size={15.5} />}
                    </button>
                  )}

                  {headings.length >= 2 && paneMode !== 'edit' && (
                    <button
                      type="button"
                      className={`icon-btn ${tocOpen ? 'active' : ''}`}
                      title="切换目录大纲"
                      onClick={() => setTocOpen((v) => !v)}
                    >
                      <ListTree size={15.5} />
                    </button>
                  )}

                  <button
                    type="button"
                    className="icon-btn desktop-nav-only"
                    title="带排版复制"
                    onClick={() => void handleCopyDocRich()}
                  >
                    <Copy size={15} />
                  </button>

                  <button
                    type="button"
                    className="icon-btn desktop-nav-only"
                    title="导出 Markdown (.md)"
                    onClick={handleExportDocMd}
                  >
                    <FileDown size={15.5} />
                  </button>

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
                    <span>{saving ? '保存中…' : '保存'}</span>
                  </button>
                </>
              )}

              <div className="atmo-dots desktop-nav-only" role="radiogroup" aria-label="主题外观">
                {ATMOSPHERE_OPTIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={atmosphere === item.id}
                    className={`atmo-dot-btn ${atmosphere === item.id ? 'active' : ''}`}
                    style={{ background: item.swatch }}
                    title={item.label}
                    onClick={() => handleSelectAtmosphere(item.id)}
                  />
                ))}
              </div>

              <button
                type="button"
                className="icon-btn"
                onClick={handleToggleTheme}
                aria-label="切换主题"
                title="切换明暗"
              >
                {resolvedTheme === 'dark' ? <Sun size={15.5} /> : <Moon size={15.5} />}
              </button>
            </div>
          </header>

          <input
            ref={imgInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void uploadDocImage(f);
              e.target.value = '';
            }}
          />

          {!selectedNode ? (
            <div className="docs-empty-stage">
              <div className="empty-state" style={{ maxWidth: 460, width: '100%' }}>
                <h3 style={{ margin: '0 0 8px', fontSize: 18, color: 'var(--ink-primary)' }}>
                  结构化长文档知识库
                </h3>
                <p style={{ margin: '0 0 18px', fontSize: 15, color: 'var(--ink-secondary)' }}>
                  从左侧目录选择文稿，或立即新建一篇支持粘贴传图与自动目录的长文档。
                </p>
                <div style={{ display: 'inline-flex', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => openCreateDialog('file', null)}
                  >
                    <FilePlus size={14} />
                    <span>新建长文档</span>
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => openCreateDialog('folder', null)}
                  >
                    <FolderPlus size={14} />
                    <span>新建文件夹</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className={`docs-panes ${paneMode !== 'split' ? 'single' : ''}`}>
              {paneMode !== 'preview' && (
                <textarea
                  ref={editorRef}
                  className="docs-editor docs-editor-v13"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  onPaste={handlePaste}
                  placeholder="在此撰写 Markdown 长文档（支持直接粘贴截图上传，⌘/Ctrl + S 保存）…"
                />
              )}
              {paneMode !== 'edit' && (
                <div ref={previewWrapRef} className="docs-preview docs-preview-v13">
                  {tocOpen && headings.length >= 2 && (
                    <nav className="reader-toc" style={{ marginBottom: 20 }} aria-label="文档目录">
                      <div className="reader-toc-toggle" style={{ cursor: 'default' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <ListTree size={14} />
                          <span>章节大纲（{headings.length}）</span>
                        </span>
                      </div>
                      <div className="reader-toc-list">
                        {headings.map((h) => (
                          <button
                            key={h.index}
                            type="button"
                            className={`reader-toc-item level-${h.level}`}
                            onClick={() => handleJumpDocHeading(h.index)}
                          >
                            {h.text}
                          </button>
                        ))}
                      </div>
                    </nav>
                  )}
                  <MarkdownBody
                    content={content}
                    onImageClick={(src, all) =>
                      setLightbox({ images: all, index: Math.max(0, all.indexOf(src)) })
                    }
                    onCopySuccess={() => notify('代码已复制')}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {dialog && (
        <div
          className="modal-backdrop"
          onClick={() => !dialogBusy && setDialog(null)}
          role="dialog"
          aria-modal="true"
        >
          <form
            className="modal-panel"
            style={{ maxWidth: 420 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleConfirmDialog}
          >
            <div className="modal-header">
              <h3 className="modal-title">
                {dialog.kind === 'create'
                  ? dialog.nodeType === 'folder'
                    ? '新建文件夹'
                    : '新建长文档'
                  : dialog.kind === 'rename'
                  ? '重命名'
                  : dialog.kind === 'delete'
                  ? '确认删除'
                  : '放弃未保存更改'}
              </h3>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setDialog(null)}
                disabled={dialogBusy}
              >
                <X size={16} />
              </button>
            </div>

            <div className="modal-body">
              {dialog.kind === 'create' || dialog.kind === 'rename' ? (
                <div className="field" style={{ marginBottom: 0 }}>
                  <label htmlFor="docs-dialog-input">
                    {dialog.kind === 'create'
                      ? dialog.nodeType === 'folder'
                        ? '文件夹名称'
                        : '文档标题'
                      : '新名称'}
                  </label>
                  <input
                    id="docs-dialog-input"
                    ref={dialogInputRef}
                    type="text"
                    className="input"
                    value={dialogInput}
                    onChange={(e) => setDialogInput(e.target.value)}
                    placeholder="输入名称后按回车确认"
                  />
                </div>
              ) : dialog.kind === 'delete' ? (
                <p style={{ margin: 0, fontSize: 15, lineHeight: 1.7, color: 'var(--ink-secondary)' }}>
                  {dialog.node.type === 'folder'
                    ? `确定删除文件夹「${dialog.node.title}」及其全部子文档吗？此操作不可撤销。`
                    : `确定永久删除文档「${dialog.node.title}」吗？`}
                </p>
              ) : (
                <p style={{ margin: 0, fontSize: 15, lineHeight: 1.7, color: 'var(--ink-secondary)' }}>
                  当前文档有尚未保存的修改，确定放弃修改并切换到「{dialog.targetNode.title}」吗？
                </p>
              )}
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn"
                onClick={() => setDialog(null)}
                disabled={dialogBusy}
              >
                取消
              </button>
              <button
                type="submit"
                className={`btn ${dialog.kind === 'delete' ? 'btn-danger-solid' : 'btn-primary'}`}
                disabled={dialogBusy}
              >
                {dialogBusy
                  ? '处理中…'
                  : dialog.kind === 'delete'
                  ? '确认删除'
                  : dialog.kind === 'discard'
                  ? '放弃并切换'
                  : '确认'}
              </button>
            </div>
          </form>
        </div>
      )}

      {lightbox && (
        <Lightbox
          images={lightbox.images}
          index={lightbox.index}
          onClose={() => setLightbox(null)}
          onChangeIndex={(i) => setLightbox((prev) => (prev ? { ...prev, index: i } : null))}
        />
      )}
      <ToastStack toasts={toasts} />
    </>
  );
};
