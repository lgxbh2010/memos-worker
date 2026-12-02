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

interface ComposerProps {
  mode: 'create' | 'edit';
  initialContent?: string;
  existingFiles?: FileMeta[];
  tags: TagInfo[];
  settings: UserSettings | null;
  inputRef?: React.RefObject<HTMLTextAreaElement | null>;
  onSubmit: (payload: {
    content: string;
    newFiles: File[];
    filesToDelete: string[];
    updateTimestamp: boolean;
  }) => Promise<void>;
  onCancel?: () => void;
  onNotify: (msg: string, kind?: 'info' | 'error') => void;
}

export const Composer: React.FC<ComposerProps> = ({
  mode,
  initialContent = '',
  existingFiles = [],
  tags,
  settings,
  inputRef,
  onSubmit,
  onCancel,
  onNotify,
}) => {
  const localRef = useRef<HTMLTextAreaElement | null>(null);
  const textareaRef = inputRef || localRef;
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
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 96), 460)}px`;
  }, [content, previewMode, textareaRef]);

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
      onNotify('写点什么再发布吧', 'error');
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
    if (e.key === 'Escape' && mode === 'edit' && onCancel) {
      e.preventDefault();
      onCancel();
    }
  };

  const visibleExistingFiles = existingFiles.filter((f) => !filesToDelete.includes(f.id));

  return (
    <div
      className={`composer ${dragOver ? 'drag-over' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
    >
      {content.trim().length > 0 && (
        <button
          type="button"
          className="composer-head-toggle"
          onClick={() => setPreviewMode((v) => !v)}
        >
          {previewMode ? '继续编辑' : '预览'}
        </button>
      )}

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
          placeholder={
            mode === 'create'
              ? '记录此刻的想法、片段或待办…（支持 Markdown、粘贴截图与 #标签）'
              : '编辑笔记正文...'
          }
        />
      ) : (
        <div className="composer-preview">
          <MarkdownBody content={content} />
        </div>
      )}

      {tagQuery && filteredTags.length > 0 && !previewMode && (
        <div className="tag-suggest-popover" role="listbox" aria-label="标签补全">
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
              <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {t.count}
              </span>
            </button>
          ))}
        </div>
      )}

      {(visibleExistingFiles.length > 0 || newFiles.length > 0) && (
        <div className="composer-files">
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
            <span key={`${f.name}-${idx}`} className="file-chip" title={`${f.name} (${formatBytes(f.size)})`}>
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

      <div className="composer-footer">
        <div className="composer-tools">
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

        <div className="composer-actions">
          {content.trim().length > 0 && (
            <span className="char-count">{content.trim().length} 字</span>
          )}
          {mode === 'edit' && (
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 12,
                color: 'var(--text-secondary)',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={!updateTimestamp}
                onChange={(e) => setUpdateTimestamp(!e.target.checked)}
                style={{ accentColor: 'var(--accent)' }}
              />
              <span>保持原时间</span>
            </label>
          )}
          {mode === 'edit' && onCancel && (
            <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={submitting}>
              取消
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary btn-pill"
            onClick={() => void submitForm()}
            disabled={submitting || uploadingImage}
          >
            <span>{submitting ? '保存中…' : mode === 'create' ? '发布' : '保存'}</span>
            <kbd className="kbd">⌘↵</kbd>
          </button>
        </div>
      </div>
    </div>
  );
};
