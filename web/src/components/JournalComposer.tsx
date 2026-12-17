import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  Feather,
  FileCode2,
  Hash,
  ImagePlus,
  LayoutTemplate,
  Loader2,
  Paperclip,
  X,
} from 'lucide-react';
import type { Note, TagInfo, UserSettings } from '../types/memo';
import { api } from '../lib/api';
import { formatBytes } from '../lib/time';
import { MarkdownBody } from './MarkdownBody';

const DRAFT_KEY = 'memos-v2-draft';

const NOTE_TEMPLATES: Array<{ label: string; desc: string; body: string }> = [
  {
    label: '服务器 / VPS 凭据',
    desc: 'IP · 账号 · 密码 · 端口',
    body: '服务器名称\nIP Address: \nUsername: root\nRoot Password: \nSSH Port: 22\n#服务器',
  },
  {
    label: 'API / 账号密钥',
    desc: '网址 · 账号 · Key',
    body: '服务名称\n网址：https://\n账号：\nAPI Key：\n#凭据',
  },
  {
    label: '网页书签收藏',
    desc: '链接 + 用途简述',
    body: 'https://\n一句话说明用途与亮点\n#书签',
  },
  {
    label: '软件 / 工具归档',
    desc: '名称 · 版本 · 说明',
    body: '工具名称与版本\n用途说明：\n#工具',
  },
  {
    label: '每日复盘 / 灵感',
    desc: '结构化记录与待办',
    body: '## 今日思考\n- \n\n- [ ] 下一步行动\n#灵感',
  },
];

interface JournalComposerProps {
  tags: TagInfo[];
  settings: UserSettings | null;
  focusTrigger: number;
  incomingText?: { id: number; text: string } | null;
  onNoteCreated: (note: Note) => void;
  onNotify: (msg: string, kind?: 'info' | 'error') => void;
}

export const JournalComposer: React.FC<JournalComposerProps> = ({
  tags,
  settings,
  focusTrigger,
  incomingText,
  onNoteCreated,
  onNotify,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const tplWrapRef = useRef<HTMLDivElement>(null);

  const [content, setContent] = useState(() => localStorage.getItem(DRAFT_KEY) || '');
  const [previewMode, setPreviewMode] = useState(false);
  const [tplOpen, setTplOpen] = useState(false);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const [tagQuery, setTagQuery] = useState<{ query: string; start: number; end: number } | null>(null);
  const [tagCursor, setTagCursor] = useState(0);

  useEffect(() => {
    if (focusTrigger > 0) {
      setPreviewMode(false);
      window.setTimeout(() => textareaRef.current?.focus(), 30);
    }
  }, [focusTrigger]);

  useEffect(() => {
    if (!incomingText?.text) return;
    setPreviewMode(false);
    setContent((prev) => (prev.trim() ? `${prev.trimEnd()}\n\n${incomingText.text}` : incomingText.text));
    window.setTimeout(() => textareaRef.current?.focus(), 60);
  }, [incomingText]);

  useEffect(() => {
    if (!tplOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (tplWrapRef.current && !tplWrapRef.current.contains(e.target as Node)) {
        setTplOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [tplOpen]);

  useEffect(() => {
    if (content) {
      localStorage.setItem(DRAFT_KEY, content);
    } else {
      localStorage.removeItem(DRAFT_KEY);
    }
  }, [content]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el || previewMode) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 74), 320)}px`;
  }, [content, previewMode]);

  const filteredTags = useMemo(() => {
    if (!tagQuery) return [];
    const q = tagQuery.query.toLowerCase();
    return tags.filter((t) => t.name.toLowerCase().includes(q)).slice(0, 8);
  }, [tagQuery, tags]);

  const updateTagSuggest = (val: string, caret: number) => {
    const before = val.slice(0, caret);
    const m = before.match(/(?:^|\s)#([\p{L}\p{N}_-]*)$/u);
    if (m) {
      const q = m[1] || '';
      const hashStart = before.length - q.length - 1;
      setTagQuery({ query: q, start: hashStart, end: caret });
      setTagCursor(0);
    } else {
      setTagQuery(null);
    }
  };

  const insertAtCursor = (prefix: string, suffix = '', placeholder = '') => {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => `${prev}${prefix}${placeholder}${suffix}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    const next = content.slice(0, start) + prefix + selected + suffix + content.slice(end);
    setContent(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + prefix.length;
      const cursorEnd = cursorStart + selected.length;
      el.setSelectionRange(cursorStart, cursorEnd);
    });
  };

  const applyTagSuggestion = (tagName: string) => {
    if (!tagQuery) return;
    const replacement = `#${tagName} `;
    const next = content.slice(0, tagQuery.start) + replacement + content.slice(tagQuery.end);
    const nextPos = tagQuery.start + replacement.length;
    setContent(next);
    setTagQuery(null);
    window.requestAnimationFrame(() => {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(nextPos, nextPos);
    });
  };

  const uploadSingleImage = async (file: File) => {
    setUploadingImage(true);
    try {
      const useImgur =
        settings?.imageUploadDestination === 'imgur' && Boolean(settings?.imgurClientId?.trim());
      const res = useImgur
        ? await api.uploadImgur(file, settings!.imgurClientId.trim())
        : await api.uploadImage(file);
      const md = `![${file.name || 'image'}](${res.url})\n`;
      insertAtCursor(md);
      onNotify('图片已插入正文');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '图片上传失败', 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleIncomingFiles = async (fileList: FileList | File[]) => {
    const arr = Array.from(fileList);
    for (const file of arr) {
      if (file.type.startsWith('image/')) {
        await uploadSingleImage(file);
      } else {
        setNewFiles((prev) => [...prev, file]);
      }
    }
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const images: File[] = [];
    for (const item of Array.from(items)) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) images.push(f);
      }
    }
    if (images.length > 0) {
      e.preventDefault();
      for (const img of images) {
        await uploadSingleImage(img);
      }
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer?.files?.length) {
      await handleIncomingFiles(e.dataTransfer.files);
    }
  };

  const submitForm = async () => {
    if (!content.trim() && newFiles.length === 0) {
      onNotify('写点什么再记下来吧', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const created = await api.createNote(content, newFiles);
      onNoteCreated(created);
      setContent('');
      setNewFiles([]);
      setPreviewMode(false);
      localStorage.removeItem(DRAFT_KEY);
      onNotify('已存入今日手账');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '保存失败', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (tagQuery && filteredTags.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setTagCursor((c) => (c + 1) % filteredTags.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setTagCursor((c) => (c - 1 + filteredTags.length) % filteredTags.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        applyTagSuggestion(filteredTags[tagCursor]?.name || filteredTags[0].name);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setTagQuery(null);
        return;
      }
    }

    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      void submitForm();
    }
  };

  return (
    <section
      className={`composer-card ${dragOver ? 'drag-over' : ''}`}
      aria-label="快速随记"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
    >
      {!previewMode ? (
        <textarea
          ref={textareaRef}
          className="composer-textarea"
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            updateTagSuggest(e.target.value, e.target.selectionStart);
          }}
          onClick={(e) => updateTagSuggest(e.currentTarget.value, e.currentTarget.selectionStart)}
          onPaste={handlePaste}
          onKeyDown={handleKeyDown}
          placeholder="写下此刻的想法、链接或待办…（支持 Markdown、直接粘贴截图与 #标签）"
        />
      ) : (
        <div className="composer-preview">
          {content.trim() ? (
            <MarkdownBody content={content} />
          ) : (
            <p style={{ margin: 0, color: 'var(--ink-muted)', fontSize: 14 }}>暂无预览内容</p>
          )}
        </div>
      )}

      {tagQuery && filteredTags.length > 0 && !previewMode && (
        <div
          className="tag-suggest-popover"
          style={{ left: 22, bottom: 56 }}
          role="listbox"
          aria-label="标签补全"
        >
          {filteredTags.map((t, idx) => (
            <button
              key={t.name}
              type="button"
              className={`tag-suggest-item ${idx === tagCursor ? 'active' : ''}`}
              onMouseDown={(e) => {
                e.preventDefault();
                applyTagSuggestion(t.name);
              }}
            >
              <span>#{t.name}</span>
              <span className="tabular" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                {t.count}
              </span>
            </button>
          ))}
        </div>
      )}

      {newFiles.length > 0 && (
        <div className="paper-editor-files">
          {newFiles.map((f, idx) => (
            <span
              key={`${f.name}-${idx}`}
              className="file-chip"
              title={`${f.name} (${formatBytes(f.size)})`}
            >
              <Paperclip size={12} />
              <span>{f.name}</span>
              <button
                type="button"
                onClick={() => setNewFiles((prev) => prev.filter((_, i) => i !== idx))}
                aria-label={`移除 ${f.name}`}
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="composer-bar">
        <div className="composer-tools-left">
          <div className="editor-tools">
            <button
              type="button"
              className="icon-btn"
              title="插入标签 (#)"
              onClick={() => insertAtCursor('#', ' ', '标签')}
            >
              <Hash size={15} strokeWidth={1.7} />
            </button>
            <button
              type="button"
              className="icon-btn"
              title="插入待办"
              onClick={() => insertAtCursor('- [ ] ', '', '待办事项')}
            >
              <CheckSquare size={15} strokeWidth={1.7} />
            </button>
            <button
              type="button"
              className="icon-btn"
              title="插入代码块"
              onClick={() => insertAtCursor('```\n', '\n```', '代码内容')}
            >
              <FileCode2 size={15} strokeWidth={1.7} />
            </button>
            <button
              type="button"
              className="icon-btn"
              title="上传图片"
              disabled={uploadingImage}
              onClick={() => imageInputRef.current?.click()}
            >
              {uploadingImage ? <Loader2 size={15} /> : <ImagePlus size={15} strokeWidth={1.7} />}
            </button>
            <button
              type="button"
              className="icon-btn"
              title="添加附件"
              onClick={() => fileInputRef.current?.click()}
            >
              <Paperclip size={15} strokeWidth={1.7} />
            </button>
            <div style={{ position: 'relative' }} ref={tplWrapRef}>
              <button
                type="button"
                className={`icon-btn ${tplOpen ? 'active' : ''}`}
                title="插入常用模板"
                onClick={() => setTplOpen((v) => !v)}
              >
                <LayoutTemplate size={15} strokeWidth={1.7} />
              </button>
              {tplOpen && (
                <div className="template-popover" role="menu" aria-label="速记模板">
                  {NOTE_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      className="template-item"
                      onClick={() => {
                        setPreviewMode(false);
                        setContent((prev) => (prev.trim() ? `${prev.trimEnd()}\n\n${tpl.body}` : tpl.body));
                        setTplOpen(false);
                        window.setTimeout(() => textareaRef.current?.focus(), 30);
                      }}
                    >
                      <span className="template-item-title">{tpl.label}</span>
                      <span className="template-item-desc">{tpl.desc}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                if (e.target.files?.length) void handleIncomingFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <input
              ref={fileInputRef}
              type="file"
              multiple
              hidden
              onChange={(e) => {
                if (e.target.files?.length) void handleIncomingFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </div>

          <div className="segmented">
            <button
              type="button"
              className={!previewMode ? 'active' : ''}
              onClick={() => setPreviewMode(false)}
            >
              撰写
            </button>
            <button
              type="button"
              className={previewMode ? 'active' : ''}
              onClick={() => setPreviewMode(true)}
            >
              预览
            </button>
          </div>
        </div>

        <div className="editor-actions">
          {content.trim().length > 0 && (
            <span className="char-count tabular">{content.trim().length} 字</span>
          )}
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void submitForm()}
            disabled={submitting || uploadingImage}
          >
            <Feather size={13.5} />
            <span>{submitting ? '存入中…' : '记下来'}</span>
            <kbd className="kbd">⌘↵</kbd>
          </button>
        </div>
      </div>
    </section>
  );
};
