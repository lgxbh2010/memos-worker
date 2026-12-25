import { Marked, Renderer } from 'marked';
import hljs from 'highlight.js';
import DOMPurify from 'dompurify';

const TAG_REGEX = /(^|[\s(>])#([\p{L}\p{N}_-]+)(?=$|[\s.,!?;:)<\]])/gu;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderMarkdown(raw: string, highlightQuery?: string | null): string {
  if (!raw) return '';

  let taskIndex = 0;
  const renderer = new Renderer();

  renderer.code = ({ text, lang }) => {
    const language = (lang || '').trim().split(/\s+/)[0];
    let highlighted = '';
    if (language && hljs.getLanguage(language)) {
      highlighted = hljs.highlight(text, { language }).value;
    } else {
      highlighted = hljs.highlightAuto(text).value;
    }
    const label = language || 'code';
    const encodedRaw = encodeURIComponent(text);
    return `<div class="md-code-block"><div class="md-code-head"><span>${escapeHtml(
      label
    )}</span><button type="button" class="md-copy-btn" data-copy-code="${encodedRaw}">复制</button></div><pre><code class="hljs language-${escapeHtml(
      label
    )}">${highlighted}</code></pre></div>`;
  };

  renderer.listitem = function (item) {
    let body = this.parser.parse(item.tokens);
    if (item.task) {
      const idx = taskIndex++;
      const checkedAttr = item.checked ? ' checked' : '';
      body = body.replace(/<input[^>]*type=["']checkbox["'][^>]*>\s*/i, '');
      return `<li class="task-list-item"><input type="checkbox" class="md-task-checkbox" data-task-index="${idx}"${checkedAttr} /><div>${body}</div></li>`;
    }
    return `<li>${body}</li>`;
  };

  renderer.link = function ({ href, title, tokens }) {
    const text = this.parser.parseInline(tokens);
    const safeHref = href || '#';
    const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
    const external = /^https?:\/\//i.test(safeHref);
    const targetAttr = external ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${escapeHtml(safeHref)}"${titleAttr}${targetAttr}>${text}</a>`;
  };

  const marked = new Marked({
    renderer,
    gfm: true,
    breaks: true,
  });

  const html = marked.parse(raw) as string;
  const clean = DOMPurify.sanitize(html, {
    ADD_ATTR: ['target', 'rel', 'data-copy-code', 'data-task-index', 'data-tag'],
  });

  const container = document.createElement('div');
  container.innerHTML = clean;
  enhanceStandaloneLinks(container);
  transformTagsInDom(container);
  if (highlightQuery && highlightQuery.trim()) {
    highlightTermsInDom(container, highlightQuery.trim());
  }
  return container.innerHTML;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function highlightTermsInDom(root: HTMLElement, query: string): void {
  const terms = query
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (terms.length === 0) return;

  const re = new RegExp(`(${terms.map(escapeRegExp).join('|')})`, 'gi');
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const parent = node.parentElement;
    if (!parent) continue;
    if (parent.closest('code, pre, button, script, style, mark')) continue;
    if (node.nodeValue && re.test(node.nodeValue)) {
      textNodes.push(node as Text);
    }
    re.lastIndex = 0;
  }

  for (const textNode of textNodes) {
    const val = textNode.nodeValue || '';
    re.lastIndex = 0;
    const frag = document.createDocumentFragment();
    let lastIdx = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(val)) !== null) {
      if (m.index > lastIdx) {
        frag.appendChild(document.createTextNode(val.slice(lastIdx, m.index)));
      }
      const mark = document.createElement('mark');
      mark.className = 'search-hit';
      mark.textContent = m[0];
      frag.appendChild(mark);
      lastIdx = m.index + m[0].length;
    }
    if (lastIdx < val.length) {
      frag.appendChild(document.createTextNode(val.slice(lastIdx)));
    }
    textNode.parentNode?.replaceChild(frag, textNode);
  }
}

function createLinkCard(anchor: HTMLAnchorElement): HTMLAnchorElement | null {
  const href = anchor.getAttribute('href') || '';
  if (!/^https?:\/\//i.test(href)) return null;

  const linkText = (anchor.textContent || '').trim();
  let parsed: URL;
  try {
    parsed = new URL(href);
  } catch {
    return null;
  }

  if (linkText !== href && linkText !== parsed.hostname && linkText !== href.replace(/\/$/, '')) {
    return null;
  }

  const host = parsed.hostname.replace(/^www\./i, '');
  const pathStr = `${parsed.pathname}${parsed.search}${parsed.hash}`.replace(/\/$/, '') || '/';

  const card = document.createElement('a');
  card.className = 'md-link-card';
  card.href = href;
  card.target = '_blank';
  card.rel = 'noopener noreferrer';

  const badge = document.createElement('span');
  badge.className = 'md-link-badge';
  badge.textContent = (host[0] || 'L').toUpperCase();

  const meta = document.createElement('span');
  meta.className = 'md-link-meta';

  const hostEl = document.createElement('span');
  hostEl.className = 'md-link-host';
  hostEl.textContent = host;

  const pathEl = document.createElement('span');
  pathEl.className = 'md-link-path';
  pathEl.textContent = pathStr === '/' ? href : pathStr;

  meta.appendChild(hostEl);
  meta.appendChild(pathEl);

  const arrow = document.createElement('span');
  arrow.className = 'md-link-arrow';
  arrow.textContent = '↗';

  card.appendChild(badge);
  card.appendChild(meta);
  card.appendChild(arrow);
  return card;
}

function enhanceStandaloneLinks(root: HTMLElement): void {
  const paragraphs = Array.from(root.querySelectorAll('p'));
  for (const p of paragraphs) {
    if (p.closest('blockquote, li')) continue;

    // Split paragraph children into line segments separated by <br>
    const segments: Node[][] = [[]];
    for (const child of Array.from(p.childNodes)) {
      if (child instanceof HTMLBRElement) {
        segments.push([]);
      } else {
        segments[segments.length - 1].push(child);
      }
    }

    const hasLinkCard = segments.some((seg) => {
      const meaningful = seg.filter(
        (n) => !(n.nodeType === Node.TEXT_NODE && !(n.nodeValue || '').trim())
      );
      return meaningful.length === 1 && meaningful[0] instanceof HTMLAnchorElement && createLinkCard(meaningful[0]) !== null;
    });

    if (!hasLinkCard) continue;

    const frag = document.createDocumentFragment();
    let pendingNodes: Node[] = [];

    const flushPending = () => {
      // Trim leading/trailing <br> or whitespace-only text
      while (
        pendingNodes.length > 0 &&
        (pendingNodes[0] instanceof HTMLBRElement ||
          (pendingNodes[0].nodeType === Node.TEXT_NODE && !(pendingNodes[0].nodeValue || '').trim()))
      ) {
        pendingNodes.shift();
      }
      while (
        pendingNodes.length > 0 &&
        (pendingNodes[pendingNodes.length - 1] instanceof HTMLBRElement ||
          (pendingNodes[pendingNodes.length - 1].nodeType === Node.TEXT_NODE &&
            !(pendingNodes[pendingNodes.length - 1].nodeValue || '').trim()))
      ) {
        pendingNodes.pop();
      }
      if (pendingNodes.length === 0) return;
      const newP = document.createElement('p');
      for (const n of pendingNodes) newP.appendChild(n);
      frag.appendChild(newP);
      pendingNodes = [];
    };

    segments.forEach((seg, segIdx) => {
      const meaningful = seg.filter(
        (n) => !(n.nodeType === Node.TEXT_NODE && !(n.nodeValue || '').trim())
      );
      const card =
        meaningful.length === 1 && meaningful[0] instanceof HTMLAnchorElement
          ? createLinkCard(meaningful[0])
          : null;

      if (card) {
        flushPending();
        frag.appendChild(card);
      } else {
        if (pendingNodes.length > 0 && segIdx > 0) {
          pendingNodes.push(document.createElement('br'));
        }
        for (const n of seg) pendingNodes.push(n);
      }
    });

    flushPending();
    p.replaceWith(frag);
  }
}

function transformTagsInDom(root: HTMLElement): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const parent = node.parentElement;
    if (!parent) continue;
    if (parent.closest('code, pre, a, button, script, style')) continue;
    if (node.nodeValue && node.nodeValue.includes('#')) {
      textNodes.push(node as Text);
    }
  }

  for (const textNode of textNodes) {
    const val = textNode.nodeValue || '';
    TAG_REGEX.lastIndex = 0;
    if (!TAG_REGEX.test(val)) continue;
    TAG_REGEX.lastIndex = 0;

    const frag = document.createDocumentFragment();
    let lastIdx = 0;
    let match: RegExpExecArray | null;
    while ((match = TAG_REGEX.exec(val)) !== null) {
      const fullStart = match.index;
      const prefix = match[1];
      const tagName = match[2];
      const prefixEnd = fullStart + prefix.length;

      if (prefixEnd > lastIdx) {
        frag.appendChild(document.createTextNode(val.slice(lastIdx, prefixEnd)));
      }
      const btn = document.createElement('span');
      btn.className = 'memo-tag-pill';
      btn.setAttribute('data-tag', tagName.toLowerCase());
      btn.setAttribute('role', 'button');
      btn.setAttribute('tabindex', '0');
      btn.textContent = `#${tagName}`;
      frag.appendChild(btn);

      lastIdx = fullStart + match[0].length;
    }
    if (lastIdx < val.length) {
      frag.appendChild(document.createTextNode(val.slice(lastIdx)));
    }
    textNode.parentNode?.replaceChild(frag, textNode);
  }
}

export function toggleTaskAtIndex(raw: string, targetIdx: number): string {
  let count = 0;
  let inFence = false;
  const lines = raw.split('\n');
  const nextLines = lines.map((line) => {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      return line;
    }
    if (inFence) return line;
    const m = line.match(/^(\s*(?:[-*+]|\d+\.)\s+\[)([ xX])(\]\s+.*)$/);
    if (m) {
      if (count === targetIdx) {
        count++;
        const nextMark = m[2] === ' ' ? 'x' : ' ';
        return `${m[1]}${nextMark}${m[3]}`;
      }
      count++;
    }
    return line;
  });
  return nextLines.join('\n');
}

export function extractPreviewSnippet(raw: string, maxLen = 140): string {
  if (/```memos-vault\s+v1:/i.test(raw)) {
    const firstLine = (raw.split(/\r?\n/).find((l) => l.trim()) || '')
      .replace(/^#+\s*/, '')
      .replace(/^(?:🔒\s*)?(?:\[加密保险箱\]|加密保险箱)\s*[·:：-]?\s*/i, '')
      .trim();
    return firstLine ? `加密保险箱 · ${firstLine}` : '端到端加密保险箱笔记';
  }
  const plain = raw
    .replace(/```[\s\S]*?```/g, ' [代码块] ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' [图片] ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*`_~-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (plain.length <= maxLen) return plain;
  return `${plain.slice(0, maxLen)}…`;
}

export function splitHighlightSegments(
  text: string,
  query?: string | null
): Array<{ text: string; hit: boolean }> {
  const q = (query || '').trim();
  if (!q || !text) return [{ text, hit: false }];
  const terms = q
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (terms.length === 0) return [{ text, hit: false }];

  const re = new RegExp(`(${terms.map(escapeRegExp).join('|')})`, 'gi');
  const out: Array<{ text: string; hit: boolean }> = [];
  let lastIdx = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > lastIdx) {
      out.push({ text: text.slice(lastIdx, m.index), hit: false });
    }
    out.push({ text: m[0], hit: true });
    lastIdx = m.index + m[0].length;
  }
  if (lastIdx < text.length) {
    out.push({ text: text.slice(lastIdx), hit: false });
  }
  return out.length > 0 ? out : [{ text, hit: false }];
}
