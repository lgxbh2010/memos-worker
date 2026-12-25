import type { FileMeta, Note } from '../types/memo';
import { isEncryptedVaultContent, parseEncryptedVaultMeta } from './cryptoVault';
import { extractPreviewSnippet } from './markdown';

export type NoteCardKind = 'bookmark' | 'vault' | 'file' | 'article' | 'quote' | 'note';
export type SecretFieldKind = 'bankcard' | 'idcard' | 'pin' | 'token' | 'generic';

export interface VaultField {
  label: string;
  value: string;
  isSecret: boolean;
  isLongToken: boolean;
  secretKind?: SecretFieldKind;
}

export type FileCategory = 'archive' | 'script' | 'doc' | 'media' | 'other';

export interface FileEntryMeta {
  file: FileMeta;
  ext: string;
  category: FileCategory;
}

export interface ClassifiedNote {
  kind: NoteCardKind;
  isEncrypted?: boolean;
  encryptedTags?: string[];
  title: string;
  // bookmark
  url?: string;
  host?: string;
  path?: string;
  toneIndex: number;
  description?: string;
  // vault or bookmark credentials
  fields: VaultField[];
  extraLines: string[];
  // article
  readingMinutes?: number;
  excerpt?: string;
  // file
  files: FileEntryMeta[];
}

export const KIND_LABELS: Record<NoteCardKind, string> = {
  bookmark: '书签',
  vault: '凭据',
  file: '文件',
  article: '长文',
  quote: '灵感',
  note: '随记',
};

const URL_RE = /https?:\/\/[^\s)<>\]"']+/i;
const IPV4_RE = /\b(?:\d{1,3}\.){3}\d{1,3}\b/;
const JWT_RE = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{10,}(?:\.[A-Za-z0-9_-]+)?\b/;
const BANK_CARD_VALUE_RE = /^(?:\d[ -]?){13,19}$/;
const ID_CARD_VALUE_RE = /^[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx]$/;
const BANK_CONTEXT_RE = /(?:银行|卡号|储蓄卡|信用卡|借记卡|开户行|支行|CVV|CVC|有效期|取款|支付密码)/i;

const SECRET_LABEL_RE =
  /(?:密码|password|pass|密钥|私钥|private\s*key|助记词|mnemonic|seed\s*phrase|恢复码|recovery|api\s*key|secret|token|令牌|银行卡|卡号|信用卡|储蓄卡|借记卡|card\s*(?:no|num|number)?|cvv|cvc|安全码|校验码|取款|支付|交易|pin|身份证|证件号|护照)/i;
const CRED_LINE_RE =
  /(?:密码|账号|用户名|username|password|api\s*key|token|令牌|密钥|私钥|助记词|银行卡|卡号|信用卡|储蓄卡|开户行|有效期|cvv|cvc|安全码|身份证|证件号|ip\s*address|ssh\s*port|端口)/i;

function detectSecretKind(label: string, value: string): {
  isSecret: boolean;
  isLongToken: boolean;
  secretKind?: SecretFieldKind;
} {
  const digitsOnly = value.replace(/[ -]/g, '');
  const isBankCard =
    (BANK_CARD_VALUE_RE.test(value.trim()) && /^\d{13,19}$/.test(digitsOnly) && /(?:卡|card|银行|account|账)/i.test(label)) ||
    (/^(?:62|4\d|5[1-5]|3[47])\d{11,17}$/.test(digitsOnly) && !/端口|port|电话|手机|phone|tel/i.test(label));

  if (isBankCard) {
    return { isSecret: true, isLongToken: false, secretKind: 'bankcard' };
  }

  if (ID_CARD_VALUE_RE.test(value.trim()) || /(?:身份证|证件号|护照)/i.test(label)) {
    return { isSecret: true, isLongToken: false, secretKind: 'idcard' };
  }

  if (/(?:cvv|cvc|安全码|校验码|pin|取款密码|支付密码|交易密码|查询密码)/i.test(label) && value.trim().length <= 8) {
    return { isSecret: true, isLongToken: false, secretKind: 'pin' };
  }

  const isLong = value.trim().length >= 38;
  const matchedSecret = SECRET_LABEL_RE.test(label) || isLong;
  if (!matchedSecret) {
    return { isSecret: false, isLongToken: false };
  }
  return {
    isSecret: true,
    isLongToken: isLong,
    secretKind: isLong ? 'token' : 'generic',
  };
}

export function maskVaultFieldValue(field: VaultField): string {
  const raw = field.value.trim();
  const digitsOnly = raw.replace(/[ -]/g, '');

  if (field.secretKind === 'bankcard' || (/^\d{13,19}$/.test(digitsOnly) && /(?:卡|card)/i.test(field.label))) {
    return `•••• •••• •••• ${digitsOnly.slice(-4)}`;
  }
  if (field.secretKind === 'idcard' && raw.length >= 10) {
    return `${raw.slice(0, 4)}••••••••••${raw.slice(-4)}`;
  }
  if (field.secretKind === 'pin') {
    return '•'.repeat(Math.max(3, Math.min(raw.length, 6)));
  }
  if ((field.secretKind === 'token' || field.isLongToken) && raw.length > 16) {
    return `${raw.slice(0, 6)}••••••••${raw.slice(-4)}`;
  }
  return '••••••••••••';
}

function hashHost(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h % 6;
}

function stripOuterParens(val: string): string {
  const s = val.trim();
  if ((s.startsWith('(') && s.endsWith(')')) || (s.startsWith('（') && s.endsWith('）'))) {
    return s.slice(1, -1).trim();
  }
  return s;
}

function classifyFile(file: FileMeta): FileEntryMeta {
  const dot = file.name.lastIndexOf('.');
  const ext = dot >= 0 ? file.name.slice(dot + 1).toLowerCase() : '';
  let category: FileCategory = 'other';
  if (['zip', 'rar', '7z', 'tar', 'gz', 'bz2'].includes(ext)) category = 'archive';
  else if (['js', 'ts', 'tsx', 'jsx', 'py', 'sh', 'ps1', 'json', 'yml', 'yaml', 'sql'].includes(ext))
    category = 'script';
  else if (['md', 'txt', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'].includes(ext))
    category = 'doc';
  else if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'mp4', 'mov', 'mp3'].includes(ext))
    category = 'media';
  return { file, ext: (ext || 'file').toUpperCase(), category };
}

function parseVaultAndLines(lines: string[]): {
  title: string;
  fields: VaultField[];
  extraLines: string[];
} {
  const fields: VaultField[] = [];
  const unusedLines: string[] = [];
  let sawIp = false;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw) continue;

    // 1. Standalone JWT line or label + wrapped JWT across lines
    const jwtMatch = raw.match(JWT_RE);
    if (jwtMatch) {
      const before = raw.slice(0, jwtMatch.index).replace(/[（(:：\s]+$/, '').trim();
      const cleanedLabel = before
        .replace(/^.*[：:]\s*/, '')
        .trim();
      const prefixHeading = before.includes('：') || before.includes(':')
        ? before.split(/[：:]/)[0].trim()
        : '';
      if (prefixHeading && !SECRET_LABEL_RE.test(prefixHeading)) {
        unusedLines.push(prefixHeading);
      }
      fields.push({
        label: cleanedLabel || '访问令牌',
        value: jwtMatch[0],
        isSecret: true,
        isLongToken: true,
        secretKind: 'token',
      });
      continue;
    }

    // 2. "Key: Value" or "Key：Value"
    const kvMatch = raw.match(/^([^：:]{1,36}?)[：:]\s*(.+)$/);
    if (kvMatch && !/^https?$/i.test(kvMatch[1].trim())) {
      const label = kvMatch[1].trim();
      const val = stripOuterParens(kvMatch[2]);
      if (val && !URL_RE.test(val)) {
        const meta = detectSecretKind(label, val);
        fields.push({
          label,
          value: val,
          ...meta,
        });
        continue;
      }
    }

    // 3. "Key (value)" without colon, e.g. "API 密钥（7582...）"
    const parenKv = raw.match(/^([^\s()（）]{1,20}(?:\s+[^\s()（）]{1,12})?)\s*[（(]([A-Za-z0-9._-]{12,})[)）]$/);
    if (parenKv) {
      const label = parenKv[1].trim();
      const val = parenKv[2].trim();
      const meta = detectSecretKind(label, val);
      fields.push({
        label,
        value: val,
        ...meta,
      });
      continue;
    }

    // 3b. Bare 15-19 digit bank card number line
    const bareDigits = raw.replace(/[ -]/g, '');
    if (BANK_CARD_VALUE_RE.test(raw) && /^(?:62|4\d|5[1-5]|3[47])\d{13,17}$/.test(bareDigits)) {
      fields.push({
        label: '银行卡号',
        value: raw,
        isSecret: true,
        isLongToken: false,
        secretKind: 'bankcard',
      });
      continue;
    }

    // 4. "SSH Port 22"
    const sshMatch = raw.match(/^SSH\s*Port\s+(\d{1,5})$/i);
    if (sshMatch) {
      fields.push({
        label: 'SSH 端口',
        value: sshMatch[1],
        isSecret: false,
        isLongToken: false,
      });
      continue;
    }

    // 5. Bare IPv4 line
    const ipOnly = raw.match(/^((?:\d{1,3}\.){3}\d{1,3})$/);
    if (ipOnly) {
      sawIp = true;
      fields.push({
        label: 'IP 地址',
        value: ipOnly[1],
        isSecret: false,
        isLongToken: false,
      });
      continue;
    }

    // 6. Bare username right after IP (e.g. "root")
    if (sawIp && /^[a-z_][a-z0-9_-]{1,24}$/i.test(raw) && !fields.some((f) => /用户|user/i.test(f.label))) {
      fields.push({
        label: '用户名',
        value: raw,
        isSecret: false,
        isLongToken: false,
      });
      continue;
    }

    unusedLines.push(raw);
  }

  // Merge bare "(eyJ...)" wrapped on next line if a label-only line preceded it
  const firstHeader = unusedLines.find((l) => !URL_RE.test(l));
  const title =
    firstHeader ||
    (fields.find((f) => /ip/i.test(f.label))?.value
      ? `服务器 ${fields.find((f) => /ip/i.test(f.label))!.value}`
      : '私密凭据');

  const extraLines = unusedLines.filter((l) => l !== title);
  return { title, fields, extraLines };
}

function parseUrlInfo(rawUrl: string): { url: string; host: string; path: string } {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.replace(/^www\./i, '');
    const p = `${u.pathname}${u.search}${u.hash}`.replace(/\/$/, '') || '/';
    return { url: rawUrl, host, path: p };
  } catch {
    return { url: rawUrl, host: rawUrl, path: '/' };
  }
}

export function parsePlaintextVaultFields(rawText: string): {
  title: string;
  fields: VaultField[];
  extraLines: string[];
} {
  const normalized = rawText
    .replace(/\r?\n\s*([（(]?eyJ)/g, '$1')
    .replace(/([A-Za-z0-9_-]{12,})\r?\n([A-Za-z0-9_-]{8,})/g, '$1$2');
  const lines = normalized.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return parseVaultAndLines(lines);
}

export function classifyNote(note: Note): ClassifiedNote {
  const raw = note.content || '';
  const trimmed = raw.trim();
  const files = (note.files || []).map(classifyFile);

  // 0. Client-side E2EE Encrypted Vault Note
  if (isEncryptedVaultContent(raw)) {
    const encMeta = parseEncryptedVaultMeta(raw);
    const encTitle = encMeta?.title || '私密加密记录';
    return {
      kind: 'vault',
      isEncrypted: true,
      encryptedTags: encMeta?.tags || [],
      title: encTitle,
      toneIndex: hashHost(encTitle),
      fields: [],
      extraLines: [],
      files,
    };
  }

  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  const hasJwt = JWT_RE.test(raw);
  const hasIp = IPV4_RE.test(raw);
  const hasBankCard =
    BANK_CONTEXT_RE.test(raw) ||
    lines.some((l) => {
      const d = l.replace(/[ -]/g, '');
      return BANK_CARD_VALUE_RE.test(l) && /^(?:62|4\d|5[1-5]|3[47])\d{13,17}$/.test(d);
    });
  const credCount = lines.filter((l) => CRED_LINE_RE.test(l)).length;
  const firstUrlMatch = raw.match(URL_RE);
  const hasImage = /!\[[^\]]*\]\([^)]+\)/.test(raw);
  const hasCodeFence = /```/.test(raw);
  const hasList = /^\s*(?:[-*+]|\d+\.)\s+/m.test(raw);

  // 1. Long Article (magazine card)
  if (trimmed.length >= 420 && !hasJwt) {
    let titleLine = lines.find((l) => !URL_RE.test(l)) || '长文笔记';
    titleLine = titleLine.replace(/^#+\s*/, '').trim();
    const urlInfo = firstUrlMatch ? parseUrlInfo(firstUrlMatch[0]) : null;
    const bodyWithoutTitle = lines
      .filter((l) => l.replace(/^#+\s*/, '').trim() !== titleLine && !/^https?:\/\/\S+$/i.test(l))
      .join('\n');
    return {
      kind: 'article',
      title: titleLine,
      url: urlInfo?.url,
      host: urlInfo?.host,
      path: urlInfo?.path,
      toneIndex: hashHost(titleLine),
      readingMinutes: Math.max(1, Math.round(trimmed.length / 450)),
      excerpt: extractPreviewSnippet(bodyWithoutTitle || trimmed, 165),
      fields: [],
      extraLines: [],
      files,
    };
  }

  // 2. File / Resource package card
  if (files.length > 0 && trimmed.length < 180 && !firstUrlMatch) {
    return {
      kind: 'file',
      title: lines[0] || files[0].file.name,
      toneIndex: hashHost(files[0].file.name),
      fields: [],
      extraLines: lines.slice(1),
      files,
    };
  }

  // 3. Bookmark card (has URL, compact length, no files; may also embed account/password!)
  if (firstUrlMatch && trimmed.length < 280 && files.length === 0 && !hasImage && !hasCodeFence) {
    const urlInfo = parseUrlInfo(firstUrlMatch[0]);
    const nonUrlLines = lines.filter((l) => l !== firstUrlMatch[0]);
    const parsedCreds = parseVaultAndLines(nonUrlLines);
    const descLines =
      parsedCreds.fields.length > 0
        ? [
            ...(parsedCreds.title && parsedCreds.title !== '私密凭据' ? [parsedCreds.title] : []),
            ...parsedCreds.extraLines,
          ]
        : nonUrlLines;

    return {
      kind: 'bookmark',
      title: urlInfo.host,
      url: urlInfo.url,
      host: urlInfo.host,
      path: urlInfo.path,
      toneIndex: hashHost(urlInfo.host),
      description: descLines.join('\n'),
      fields: parsedCreds.fields,
      extraLines: [],
      files,
    };
  }

  // 4. Vault / Server / Bank Card / Credential card
  if (hasJwt || hasIp || hasBankCard || credCount >= 2) {
    // Collapse accidental wrapped lines around parenthesized tokens (e.g., TMDB JWT)
    const normalizedText = raw.replace(/\r?\n\s*([（(]?eyJ)/g, '$1').replace(/([A-Za-z0-9_-]{12,})\r?\n([A-Za-z0-9_-]{8,})/g, '$1$2');
    const normLines = normalizedText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const parsed = parseVaultAndLines(normLines);
    if (parsed.fields.length > 0) {
      return {
        kind: 'vault',
        title: parsed.title,
        toneIndex: hashHost(parsed.title),
        fields: parsed.fields,
        extraLines: parsed.extraLines,
        files,
      };
    }
  }

  // 5. Quote / Minimal short thought card
  if (
    files.length === 0 &&
    !firstUrlMatch &&
    !hasImage &&
    !hasCodeFence &&
    !hasList &&
    trimmed.length > 0 &&
    trimmed.length <= 100 &&
    lines.length <= 3 &&
    !/#\S+/.test(trimmed)
  ) {
    return {
      kind: 'quote',
      title: extractPreviewSnippet(trimmed, 40),
      toneIndex: hashHost(trimmed),
      fields: [],
      extraLines: lines,
      files,
    };
  }

  // 6. Standard Markdown card
  return {
    kind: 'note',
    title: extractPreviewSnippet(trimmed, 48) || '随记',
    toneIndex: hashHost(String(note.id)),
    fields: [],
    extraLines: [],
    files,
  };
}
