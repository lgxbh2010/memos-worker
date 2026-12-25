import React, { useMemo, useRef } from 'react';
import { renderMarkdown } from '../lib/markdown';

interface MarkdownBodyProps {
  content: string;
  className?: string;
  highlightQuery?: string | null;
  onTagClick?: (tag: string) => void;
  onToggleTask?: (taskIndex: number) => void;
  onImageClick?: (src: string, allImages: string[]) => void;
  onCopySuccess?: () => void;
}

export const MarkdownBody: React.FC<MarkdownBodyProps> = ({
  content,
  className = '',
  highlightQuery,
  onTagClick,
  onToggleTask,
  onImageClick,
  onCopySuccess,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const html = useMemo(() => renderMarkdown(content, highlightQuery), [content, highlightQuery]);

  const handleClick = async (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;

    // 1. Copy code block
    const copyBtn = target.closest<HTMLButtonElement>('[data-copy-code]');
    if (copyBtn) {
      e.preventDefault();
      e.stopPropagation();
      const rawCode = decodeURIComponent(copyBtn.getAttribute('data-copy-code') || '');
      try {
        await navigator.clipboard.writeText(rawCode);
        copyBtn.textContent = '已复制';
        onCopySuccess?.();
        window.setTimeout(() => {
          copyBtn.textContent = '复制';
        }, 1500);
      } catch {
        // ignore clipboard errors
      }
      return;
    }

    // 2. Tag pill click
    const tagEl = target.closest<HTMLElement>('[data-tag]');
    if (tagEl && onTagClick) {
      e.preventDefault();
      e.stopPropagation();
      const tag = tagEl.getAttribute('data-tag');
      if (tag) onTagClick(tag);
      return;
    }

    // 3. Task checkbox toggle
    if (target instanceof HTMLInputElement && target.classList.contains('md-task-checkbox')) {
      e.stopPropagation();
      if (onToggleTask) {
        const idx = parseInt(target.getAttribute('data-task-index') || '-1', 10);
        if (idx >= 0) onToggleTask(idx);
      } else {
        e.preventDefault();
      }
      return;
    }

    // 4. Image click -> Lightbox
    if (target instanceof HTMLImageElement && onImageClick) {
      e.preventDefault();
      e.stopPropagation();
      const imgs = Array.from(containerRef.current?.querySelectorAll('img') ?? []).map(
        (img) => img.currentSrc || img.src
      );
      onImageClick(target.currentSrc || target.src, imgs.length ? imgs : [target.src]);
    }
  };

  return (
    <div
      ref={containerRef}
      className={`md-content ${className}`.trim()}
      onClick={handleClick}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};
