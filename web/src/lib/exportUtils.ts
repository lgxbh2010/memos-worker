import type { Note } from '../types/memo';
import { formatFullTime } from './time';

export interface TocHeading {
  index: number;
  level: number;
  text: string;
}

/**
 * 从 Markdown 原文中提取标题，用于自动生成可跳转目录大纲
 */
export function extractHeadings(raw: string): TocHeading[] {
  const lines = raw.split('\n');
  const headings: TocHeading[] = [];
  let inFence = false;
  let idx = 0;

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = line.match(/^(#{1,4})\s+(.+?)\s*#*$/);
    if (m) {
      const cleanText = m[2]
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/[`*_~]/g, '')
        .trim();
      if (cleanText) {
        headings.push({ index: idx++, level: m[1].length, text: cleanText });
      }
    }
  }
  return headings;
}

/**
 * 带排版复制：将渲染后的 Markdown DOM 附带内联样式写入剪贴板（兼容公众号/知乎/飞书/Word）
 */
export async function copyRichHtmlFromElement(
  sourceEl: HTMLElement,
  fallbackMarkdown: string
): Promise<'rich' | 'plain'> {
  const clone = sourceEl.cloneNode(true) as HTMLElement;

  // 移除复制按钮等交互元素
  clone.querySelectorAll('.md-copy-btn').forEach((el) => el.remove());

  clone.setAttribute(
    'style',
    "font-family: 'Microsoft YaHei', 'PingFang SC', sans-serif; font-size: 15px; line-height: 1.8; color: #1b1f26;"
  );

  clone.querySelectorAll('h1, h2, h3, h4').forEach((h) => {
    const tag = h.tagName.toLowerCase();
    const size = tag === 'h1' ? '22px' : tag === 'h2' ? '18px' : '16px';
    h.setAttribute(
      'style',
      `font-size: ${size}; font-weight: 700; line-height: 1.4; color: #1b1f26; margin: 18px 0 8px;`
    );
  });

  clone.querySelectorAll('p').forEach((p) => {
    p.setAttribute('style', 'margin: 8px 0; line-height: 1.8; color: #1b1f26;');
  });

  clone.querySelectorAll('blockquote').forEach((bq) => {
    bq.setAttribute(
      'style',
      'margin: 12px 0; padding: 8px 14px; border-left: 3px solid #2d5da1; background: #f0f2f6; color: #434a57;'
    );
  });

  clone.querySelectorAll('pre').forEach((pre) => {
    pre.setAttribute(
      'style',
      'margin: 10px 0; padding: 12px 14px; background: #f0f2f6; border-radius: 8px; font-family: Consolas, monospace; font-size: 13px; line-height: 1.6; overflow-x: auto;'
    );
  });

  clone.querySelectorAll('code').forEach((code) => {
    if (!code.closest('pre')) {
      code.setAttribute(
        'style',
        'background: #ebeef4; color: #244b85; padding: 2px 6px; border-radius: 4px; font-size: 13px;'
      );
    }
  });

  clone.querySelectorAll('table').forEach((tbl) => {
    tbl.setAttribute('style', 'width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 14px;');
  });
  clone.querySelectorAll('th, td').forEach((cell) => {
    cell.setAttribute('style', 'border: 1px solid #d5dae2; padding: 8px 10px; text-align: left;');
  });

  const htmlString = `<div>${clone.innerHTML}</div>`;

  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    try {
      const item = new ClipboardItem({
        'text/html': new Blob([htmlString], { type: 'text/html' }),
        'text/plain': new Blob([fallbackMarkdown], { type: 'text/plain' }),
      });
      await navigator.clipboard.write([item]);
      return 'rich';
    } catch {
      // Fall back to plain text below
    }
  }

  await navigator.clipboard.writeText(fallbackMarkdown);
  return 'plain';
}

export function triggerDownloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function sanitizeFilename(name: string, fallback = 'note'): string {
  const cleaned = name
    .replace(/[#>*`[\]()/\\:*?"<>|\r\n]+/g, ' ')
    .trim()
    .slice(0, 36)
    .replace(/\s+/g, '-');
  return cleaned || fallback;
}

export function downloadSingleMarkdown(note: Note): void {
  const firstLine = note.content.split('\n').find((l) => l.trim()) || `memo-${note.id}`;
  const slug = sanitizeFilename(firstLine, `memo-${note.id}`);
  const blob = new Blob([note.content], { type: 'text/markdown;charset=utf-8' });
  triggerDownloadBlob(blob, `${slug}-${note.id}.md`);
}

/**
 * 导出高颜值长图 PNG（纯 Canvas 2D 排版绘制，2x 高清，无跨域污染）
 */
export function exportNoteAsLongImage(note: Note): void {
  const width = 920;
  const paddingX = 56;
  const innerWidth = width - paddingX * 2;
  const dpr = 2;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const fontFamily = "'Microsoft YaHei', 'PingFang SC', sans-serif";

  const wrapText = (text: string, maxW: number, font: string): string[] => {
    ctx.font = font;
    const lines: string[] = [];
    for (const para of text.split('\n')) {
      if (!para.trim()) {
        lines.push('');
        continue;
      }
      let cur = '';
      for (const ch of Array.from(para)) {
        const test = cur + ch;
        if (ctx.measureText(test).width > maxW && cur.length > 0) {
          lines.push(cur);
          cur = ch;
        } else {
          cur = test;
        }
      }
      if (cur) lines.push(cur);
    }
    return lines;
  };

  interface Block {
    kind: 'h' | 'p' | 'quote' | 'code' | 'gap';
    lines: string[];
  }

  const blocks: Block[] = [];
  const rawLines = note.content.split('\n');
  let inCode = false;
  let codeBuf: string[] = [];

  for (const rawLine of rawLines) {
    if (/^\s*```/.test(rawLine)) {
      if (inCode) {
        blocks.push({ kind: 'code', lines: codeBuf.flatMap((l) => wrapText(l, innerWidth - 32, `14px ${fontFamily}`)) });
        codeBuf = [];
        inCode = false;
      } else {
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      codeBuf.push(rawLine);
      continue;
    }
    const trimmed = rawLine.trim();
    if (!trimmed) {
      blocks.push({ kind: 'gap', lines: [] });
      continue;
    }
    const hm = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (hm) {
      blocks.push({ kind: 'h', lines: wrapText(hm[1], innerWidth, `700 22px ${fontFamily}`) });
      continue;
    }
    if (trimmed.startsWith('>')) {
      const q = trimmed.replace(/^>\s?/, '');
      blocks.push({ kind: 'quote', lines: wrapText(q, innerWidth - 28, `16px ${fontFamily}`) });
      continue;
    }
    const cleanP = trimmed
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '[图片: $1]')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)');
    blocks.push({ kind: 'p', lines: wrapText(cleanP, innerWidth, `16px ${fontFamily}`) });
  }
  if (inCode && codeBuf.length > 0) {
    blocks.push({ kind: 'code', lines: codeBuf.flatMap((l) => wrapText(l, innerWidth - 32, `14px ${fontFamily}`)) });
  }

  // 计算总高度
  let totalH = 110; // header
  for (const b of blocks) {
    if (b.kind === 'gap') totalH += 10;
    else if (b.kind === 'h') totalH += b.lines.length * 32 + 12;
    else if (b.kind === 'quote') totalH += b.lines.length * 28 + 18;
    else if (b.kind === 'code') totalH += Math.max(b.lines.length, 1) * 23 + 28;
    else totalH += b.lines.length * 28 + 8;
  }
  totalH += 88; // footer

  const outerPad = 36;
  const fullW = width + outerPad * 2;
  const fullH = Math.max(totalH + outerPad * 2, 360);

  canvas.width = fullW * dpr;
  canvas.height = fullH * dpr;
  ctx.scale(dpr, dpr);

  // 冷石板灰背景
  ctx.fillStyle = '#62666e';
  ctx.fillRect(0, 0, fullW, fullH);

  // 卡片圆角底面
  const cx = outerPad;
  const cy = outerPad;
  const cw = width;
  const ch = fullH - outerPad * 2;
  ctx.fillStyle = '#f9fafb';
  ctx.beginPath();
  ctx.roundRect(cx, cy, cw, ch, 18);
  ctx.fill();

  // 顶部栏
  ctx.fillStyle = '#2d5da1';
  ctx.beginPath();
  ctx.roundRect(cx + paddingX, cy + 40, 28, 28, 7);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 16px ${fontFamily}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('M', cx + paddingX + 7.5, cy + 54);

  ctx.fillStyle = '#1b1f26';
  ctx.font = `700 18px ${fontFamily}`;
  ctx.fillText('Memos', cx + paddingX + 38, cy + 54);

  ctx.fillStyle = '#5f6775';
  ctx.font = `13px ${fontFamily}`;
  ctx.textAlign = 'right';
  ctx.fillText(formatFullTime(note.created_at), cx + cw - paddingX, cy + 54);
  ctx.textAlign = 'left';

  ctx.strokeStyle = 'rgba(27, 31, 38, 0.09)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx + paddingX, cy + 86);
  ctx.lineTo(cx + cw - paddingX, cy + 86);
  ctx.stroke();

  // 正文绘制
  let y = cy + 112;
  ctx.textBaseline = 'top';
  for (const b of blocks) {
    if (b.kind === 'gap') {
      y += 10;
      continue;
    }
    if (b.kind === 'h') {
      ctx.fillStyle = '#1b1f26';
      ctx.font = `700 21px ${fontFamily}`;
      for (const l of b.lines) {
        ctx.fillText(l, cx + paddingX, y);
        y += 32;
      }
      y += 10;
    } else if (b.kind === 'quote') {
      const qh = b.lines.length * 28 + 8;
      ctx.fillStyle = '#2d5da1';
      ctx.fillRect(cx + paddingX, y, 3, qh);
      ctx.fillStyle = '#434a57';
      ctx.font = `16px ${fontFamily}`;
      for (const l of b.lines) {
        ctx.fillText(l, cx + paddingX + 16, y + 4);
        y += 28;
      }
      y += 14;
    } else if (b.kind === 'code') {
      const boxH = Math.max(b.lines.length, 1) * 23 + 20;
      ctx.fillStyle = '#f0f2f6';
      ctx.beginPath();
      ctx.roundRect(cx + paddingX, y, innerWidth, boxH, 10);
      ctx.fill();
      ctx.fillStyle = '#244b85';
      ctx.font = `14px ${fontFamily}`;
      let codeY = y + 10;
      for (const l of b.lines) {
        ctx.fillText(l, cx + paddingX + 16, codeY);
        codeY += 23;
      }
      y += boxH + 10;
    } else {
      ctx.fillStyle = '#1b1f26';
      ctx.font = `16px ${fontFamily}`;
      for (const l of b.lines) {
        ctx.fillText(l, cx + paddingX, y);
        y += 28;
      }
      y += 6;
    }
  }

  // 页脚
  const footY = cy + ch - 46;
  ctx.strokeStyle = 'rgba(27, 31, 38, 0.09)';
  ctx.beginPath();
  ctx.moveTo(cx + paddingX, footY - 14);
  ctx.lineTo(cx + cw - paddingX, footY - 14);
  ctx.stroke();

  ctx.fillStyle = '#5f6775';
  ctx.font = `13px ${fontFamily}`;
  ctx.fillText(`共 ${note.content.trim().length} 字 · 由 Memos 个人知识画廊生成`, cx + paddingX, footY);

  canvas.toBlob((blob) => {
    if (blob) {
      triggerDownloadBlob(blob, `memo-${note.id}.png`);
    }
  }, 'image/png');
}

/**
 * 零依赖标准 ZIP 打包器（STORE 模式，UTF-8 文件名支持）
 */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function buildZipBlob(entries: Array<{ name: string; content: string | Uint8Array }>): Blob {
  const enc = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = enc.encode(entry.name);
    const data = typeof entry.content === 'string' ? enc.encode(entry.content) : entry.content;
    const sum = crc32(data);

    // Local File Header (30 bytes + name)
    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 flag
    lv.setUint16(8, 0, true); // STORE
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, sum, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lh.set(nameBytes, 30);

    localParts.push(lh, data);

    // Central Directory Header (46 bytes + name)
    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, sum, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);

    centralParts.push(ch);
    offset += lh.length + data.length;
  }

  let centralSize = 0;
  for (const p of centralParts) centralSize += p.length;

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const allParts = [...localParts, ...centralParts, eocd];
  const totalBytes = allParts.reduce((sum, p) => sum + p.byteLength, 0);
  const merged = new Uint8Array(totalBytes);
  let pos = 0;
  for (const part of allParts) {
    merged.set(part, pos);
    pos += part.byteLength;
  }
  return new Blob([merged.buffer], { type: 'application/zip' });
}
