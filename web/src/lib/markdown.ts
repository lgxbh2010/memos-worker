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

export function renderMarkdown(raw: string): string {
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
      // marked prepends a default checkbox input when task=true; strip any existing checkbox first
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

  // Transform #tags only inside text nodes outside <code>, <pre>, <a>
  const container = document.createElement('div');
  container.innerHTML = clean;
  transformTagsInDom(container);
  return container.innerHTML;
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
