import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  FileCode2,
  Hash,
  ImagePlus,
  Loader2,
  Paperclip,
  X,
} from 'lucide-react';
import type { FileMeta, TagInfo, UserSettings } from '../types/memo';
import { api } from '../lib/api';
import { formatBytes } from '../lib/time';
import { MarkdownBody } from './MarkdownBody';

const DRAFT_KEY = 'memos-v2-draft';

interface PaperEditorProps {
  mode: 'create' | 'edit';
  initialContent?: string;
  existingFiles?: FileMeta[];
  tags: TagInfo[];
  settings: UserSettings | null;
  autoFocus?: boolean;
  onSubmit: (payload: {
    content: string;
    newFiles: File[];
    filesToDelete: string[];
    updateTimestamp: boolean;
  }) => Promise<void>;
  onCancel?: () => void;
  onNotify: (msg: string, kind?: 'info' | 'error') => void;
}

export const PaperEditor: React.FC<PaperEditorProps> = ({
  mode,
  initialContent = '',
  existingFiles = [],
  tags,
  settings,
  autoFocus = true,
  onSubmit,
  onCancel,
  onNotify,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [content, setContent] = useState(() => {
    if (mode === 'create') {
      return localStorage.getItem(DRAFT_KEY) || '';
    }
    return initialContent;
  });
  const [previewMode, setPreviewMode] = useState(false);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [filesToDelete, setFilesToDelete] = useState<string[]>([]);
  const [updateTimestamp, setUpdateTimestamp] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const [tagQuery, setTagQuery] = useState<{ query: string; start: number; end: number } | null>(null);
  const [tagCursor, setTagCursor] = useState(0);

  useEffect(() => {
    if (autoFocus && !previewMode) {
      window.setTimeout(() => textareaRef.current?.focus(), 20);
    }
  }, [autoFocus, previewMode]);

  useEffect(() => {
    if (mode === 'create') {
      if (content) {
        localStorage.setItem(DRAFT_KEY, content);
      } else {
        localStorage.removeItem(DRAFT_KEY);
      }
    }
  }, [content, mode]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el || previewMode) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 280)}px`;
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
    const remainingExisting = existingFiles.filter((f) => !filesToDelete.includes(f.id));
    if (mode === 'create' && !content.trim() && newFiles.length === 0) {
      onNotify('写点什么再保存吧', 'error');
      return;
    }
    if (
      mode === 'edit' &&
      !content.trim() &&
      newFiles.length === 0 &&
      remainingExisting.length === 0
    ) {
      if (!window.confirm('清空内容与附件将直接删除该笔记，确定继续？')) return;
    }
    setSubmitting(true);
    try {
      await onSubmit({
        content,
        newFiles,
        filesToDelete,
        updateTimestamp,
      });
      if (mode === 'create') {
        setContent('');
        setNewFiles([]);
        setPreviewMode(false);
        localStorage.removeItem(DRAFT_KEY);
      }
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
      return;
    }
    if (e.key === 'Escape' && onCancel) {
      e.preventDefault();
      onCancel();
    }
  };

  const visibleExistingFiles = existingFiles.filter((f) => !filesToDelete.includes(f.id));

  return (
    <div
      className="paper-editor"
      style={dragOver ? { outline: '1.5px dashed var(--seal-red)', outlineOffset: 10 } : undefined}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
    >
      <div className="paper-editor-header">
        <span className="paper-editor-title">{mode === 'create' ? '新随记' : '编辑正文'}</span>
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

      {!previewMode ? (
        <textarea
          ref={textareaRef}
          className="paper-textarea"
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            updateTagSuggest(e.target.value, e.target.selectionStart);
          }}
          onClick={(e) => updateTagSuggest(e.currentTarget.value, e.currentTarget.selectionStart)}
          onPaste={handlePaste}
          onKeyDown={handleKeyDown}
          placeholder="落笔即存。支持 Markdown 语法、直接粘贴截图与 #标签 归档…"
        />
      ) : (
        <div className="paper-preview">
          {content.trim() ? (
            <MarkdownBody content={content} />
          ) : (
            <p style={{ color: 'var(--ink-muted)', fontSize: 14 }}>暂无预览内容</p>
          )}
        </div>
      )}

      {tagQuery && filteredTags.length > 0 && !previewMode && (
        <div
          className="tag-suggest-popover"
          style={{ position: 'absolute', left: 0, bottom: 56 }}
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
              <span className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                {t.count}
              </span>
            </button>
          ))}
        </div>
      )}

      {(visibleExistingFiles.length > 0 || newFiles.length > 0) && (
        <div className="paper-editor-files">
          {visibleExistingFiles.map((f) => (
            <span key={f.id} className="file-chip" title={f.name}>
              <Paperclip size={12} />
              <span>{f.name}</span>
              <button
                type="button"
                onClick={() => setFilesToDelete((prev) => [...prev, f.id])}
                aria-label={`移除 ${f.name}`}
              >
                <X size={12} />
              </button>
            </span>
          ))}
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

      <div className="paper-editor-bar">
        <div className="editor-tools">
          <button
            type="button"
            className="icon-btn"
            title="插入标签 (#)"
            onClick={() => insertAtCursor('#', ' ', '标签')}
          >
            <Hash size={15} strokeWidth={1.65} />
          </button>
          <button
            type="button"
            className="icon-btn"
            title="插入待办"
            onClick={() => insertAtCursor('- [ ] ', '', '待办事项')}
          >
            <CheckSquare size={15} strokeWidth={1.65} />
          </button>
          <button
            type="button"
            className="icon-btn"
            title="插入代码块"
            onClick={() => insertAtCursor('```\n', '\n```', '代码内容')}
          >
            <FileCode2 size={15} strokeWidth={1.65} />
          </button>
          <button
            type="button"
            className="icon-btn"
            title="上传图片"
            disabled={uploadingImage}
            onClick={() => imageInputRef.current?.click()}
          >
            {uploadingImage ? <Loader2 size={15} /> : <ImagePlus size={15} strokeWidth={1.65} />}
          </button>
          <button
            type="button"
            className="icon-btn"
            title="添加附件"
            onClick={() => fileInputRef.current?.click()}
          >
            <Paperclip size={15} strokeWidth={1.65} />
          </button>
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

        <div className="editor-actions">
          {content.trim().length > 0 && (
            <span className="char-count tabular">{content.trim().length} 字</span>
          )}
          {mode === 'edit' && (
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 12,
                color: 'var(--ink-secondary)',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={!updateTimestamp}
                onChange={(e) => setUpdateTimestamp(!e.target.checked)}
                style={{ accentColor: 'var(--seal-red)' }}
              />
              <span>保持原时间</span>
            </label>
          )}
          {onCancel && (
            <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={submitting}>
              取消
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void submitForm()}
            disabled={submitting || uploadingImage}
          >
            <span>{submitting ? '保存中…' : mode === 'create' ? '保存笔记' : '保存修改'}</span>
            <kbd className="kbd">⌘↵</kbd>
          </button>
        </div>
      </div>
    </div>
  );
};
