/**
 * 浏览器端到端加密保险箱引擎（Web Crypto API · PBKDF2-HMAC-SHA256 + AES-256-GCM）
 * 明文与解锁口令仅在浏览器内存中短时驻留，D1 数据库、JSON 备份与 MCP 接口均只存储密文。
 */

const VAULT_FENCE_RE = /```memos-vault\s+(v1:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=\s]+?)\s*```/i;
const PBKDF2_ITERATIONS = 210_000;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/\s+/g, '');
  const binary = atob(clean);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function deriveAesKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export function isEncryptedVaultContent(content: string): boolean {
  if (!content) return false;
  return VAULT_FENCE_RE.test(content);
}

export interface EncryptedVaultMeta {
  title: string;
  tags: string[];
  payload: string;
}

export function parseEncryptedVaultMeta(content: string): EncryptedVaultMeta | null {
  if (!content) return null;
  const match = content.match(VAULT_FENCE_RE);
  if (!match) return null;

  const payload = match[1].replace(/\s+/g, '');
  const beforeFence = content.slice(0, match.index).trim();
  const afterFence = content.slice((match.index || 0) + match[0].length).trim();
  const outerText = [beforeFence, afterFence].filter(Boolean).join(' ');

  const tags: string[] = [];
  const tagMatches = outerText.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]+)/gu);
  for (const m of tagMatches) {
    const tag = m[1].toLowerCase();
    if (!tags.includes(tag)) tags.push(tag);
  }

  const firstLine = (beforeFence.split(/\r?\n/).find((l) => l.trim()) || '')
    .replace(/^#+\s*/, '')
    .replace(/^(?:🔒\s*)?(?:\[加密保险箱\]|加密保险箱)\s*[·:：-]?\s*/i, '')
    .replace(/(?:^|\s)#[\p{L}\p{N}_-]+/gu, '')
    .trim();

  return {
    title: firstLine || '私密加密记录',
    tags,
    payload,
  };
}

export async function encryptVaultNote(params: {
  title: string;
  plaintext: string;
  password: string;
  tags?: string[];
}): Promise<string> {
  const pwd = params.password;
  if (!pwd || pwd.length < 4) {
    throw new Error('请设置至少 4 位独立解锁口令');
  }
  if (!params.plaintext.trim()) {
    throw new Error('加密正文不能为空');
  }
  if (!window.crypto?.subtle) {
    throw new Error('当前浏览器环境不支持 Web Crypto 安全加密');
  }

  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(pwd, salt);

  const encoded = new TextEncoder().encode(params.plaintext);
  const cipherBuf = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    encoded
  );

  const payload = `v1:${bytesToBase64(salt)}:${bytesToBase64(iv)}:${bytesToBase64(
    new Uint8Array(cipherBuf)
  )}`;

  const rawTitle = (params.title || '').trim();
  const inlineTagsFromTitle = Array.from(
    rawTitle.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]+)/gu)
  ).map((m) => m[1]);
  const cleanTitle =
    rawTitle
      .replace(/^(?:🔒\s*)?(?:\[加密保险箱\]|加密保险箱)\s*[·:：-]?\s*/i, '')
      .replace(/(?:^|\s)#[\p{L}\p{N}_-]+/gu, '')
      .trim() || '私密加密记录';

  const mergedTags = Array.from(
    new Set([
      ...(params.tags || []).map((t) => t.replace(/^#/, '').trim()).filter(Boolean),
      ...inlineTagsFromTitle,
    ])
  );
  const tagSuffix = mergedTags.length > 0 ? ` ${mergedTags.map((t) => `#${t}`).join(' ')}` : ' #保险箱';

  return `[加密保险箱] ${cleanTitle}${tagSuffix}\n\n\`\`\`memos-vault\n${payload}\n\`\`\``;
}

export async function decryptVaultNote(content: string, password: string): Promise<string> {
  if (!password) {
    throw new Error('请输入解锁口令');
  }
  const meta = parseEncryptedVaultMeta(content);
  if (!meta) {
    throw new Error('未检测到有效的加密数据块');
  }
  const parts = meta.payload.split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new Error('不支持的加密版本');
  }

  try {
    const salt = base64ToBytes(parts[1]);
    const iv = base64ToBytes(parts[2]);
    const cipherBytes = base64ToBytes(parts[3]);
    const key = await deriveAesKey(password, salt);
    const plainBuf = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      cipherBytes as BufferSource
    );
    return new TextDecoder().decode(plainBuf);
  } catch {
    throw new Error('解锁口令错误，无法解密此保险箱笔记');
  }
}
