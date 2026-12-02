import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

interface LightboxProps {
  images: string[];
  index: number;
  onClose: () => void;
  onChangeIndex: (next: number) => void;
}

export const Lightbox: React.FC<LightboxProps> = ({
  images,
  index,
  onClose,
  onChangeIndex,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && images.length > 1) {
        onChangeIndex((index - 1 + images.length) % images.length);
      }
      if (e.key === 'ArrowRight' && images.length > 1) {
        onChangeIndex((index + 1) % images.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [images.length, index, onClose, onChangeIndex]);

  if (images.length === 0) return null;
  const current = images[index] || images[0];

  return (
    <div className="lightbox-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <button type="button" className="lightbox-close" onClick={onClose} aria-label="关闭预览">
        <X size={18} />
      </button>
      {images.length > 1 && (
        <button
          type="button"
          className="lightbox-nav prev"
          onClick={(e) => {
            e.stopPropagation();
            onChangeIndex((index - 1 + images.length) % images.length);
          }}
          aria-label="上一张"
        >
          <ChevronLeft size={20} />
        </button>
      )}
      <img
        className="lightbox-img"
        src={current}
        alt="图片预览"
        onClick={(e) => e.stopPropagation()}
      />
      {images.length > 1 && (
        <button
          type="button"
          className="lightbox-nav next"
          onClick={(e) => {
            e.stopPropagation();
            onChangeIndex((index + 1) % images.length);
          }}
          aria-label="下一张"
        >
          <ChevronRight size={20} />
        </button>
      )}
    </div>
  );
};
