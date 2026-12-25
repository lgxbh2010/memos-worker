import type {
  AttachmentsResponse,
  DocsNode,
  Note,
  NotesResponse,
  PublicNote,
  ShareResult,
  Stats,
  TagInfo,
  TimelineData,
  UserSettings,
} from '../types/memo';

export class UnauthorizedError extends Error {
  constructor() {
    super('Unauthorized');
    this.name = 'UnauthorizedError';
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    ...init,
  });

  if (res.status === 401) {
    throw new UnauthorizedError();
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!res.ok) {
    const errObj = data as { error?: string; message?: string } | null;
    const msg = errObj?.message || errObj?.error || `请求失败 (${res.status})`;
    throw new Error(msg);
  }

  return data as T;
}

export const api = {
  login(username: string, password: string) {
    return requestJson<{ success: boolean }>('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
  },

  logout() {
    return requestJson<{ success: boolean }>('/api/logout', { method: 'POST' });
  },

  getNotes(params: {
    page?: number;
    tag?: string | null;
    startTimestamp?: number | null;
    endTimestamp?: number | null;
    favorites?: boolean;
    archived?: boolean;
  }) {
    const qs = new URLSearchParams();
    qs.set('page', String(params.page ?? 1));
    if (params.tag) qs.set('tag', params.tag);
    if (params.startTimestamp != null && params.endTimestamp != null) {
      qs.set('startTimestamp', String(params.startTimestamp));
      qs.set('endTimestamp', String(params.endTimestamp));
    }
    if (params.favorites) qs.set('favorites', 'true');
    if (params.archived) qs.set('archived', 'true');
    return requestJson<NotesResponse>(`/api/notes?${qs.toString()}`);
  },

  getNote(id: number) {
    return requestJson<Note>(`/api/notes/${id}`);
  },

  searchNotes(params: {
    q: string;
    page?: number;
    tag?: string | null;
    startTimestamp?: number | null;
    endTimestamp?: number | null;
    favorites?: boolean;
    archived?: boolean;
  }) {
    const qs = new URLSearchParams();
    qs.set('q', params.q);
    qs.set('page', String(params.page ?? 1));
    if (params.tag) qs.set('tag', params.tag);
    if (params.startTimestamp != null && params.endTimestamp != null) {
      qs.set('startTimestamp', String(params.startTimestamp));
      qs.set('endTimestamp', String(params.endTimestamp));
    }
    if (params.favorites) qs.set('favorites', 'true');
    if (params.archived) qs.set('archived', 'true');
    return requestJson<NotesResponse>(`/api/search?${qs.toString()}`);
  },

  createNote(content: string, files: File[]) {
    const fd = new FormData();
    fd.append('content', content);
    for (const file of files) {
      fd.append('file', file);
    }
    return requestJson<Note>('/api/notes', {
      method: 'POST',
      body: fd,
    });
  },

  updateNote(
    id: number,
    options: {
      content?: string;
      updateTimestamp?: boolean;
      filesToDelete?: string[];
      newFiles?: File[];
      isPinned?: boolean;
      isFavorited?: boolean;
      isArchived?: boolean;
    }
  ) {
    const fd = new FormData();
    if (options.content !== undefined) {
      fd.append('content', options.content);
      fd.append('update_timestamp', options.updateTimestamp === false ? 'false' : 'true');
      fd.append('filesToDelete', JSON.stringify(options.filesToDelete ?? []));
      for (const f of options.newFiles ?? []) {
        fd.append('file', f);
      }
    }
    if (options.isPinned !== undefined) {
      fd.append('isPinned', options.isPinned ? 'true' : 'false');
    }
    if (options.isFavorited !== undefined) {
      fd.append('isFavorited', options.isFavorited ? 'true' : 'false');
    }
    if (options.isArchived !== undefined) {
      fd.append('is_archived', options.isArchived ? 'true' : 'false');
    }
    return requestJson<Note & { noteDeleted?: boolean }>(`/api/notes/${id}`, {
      method: 'PUT',
      body: fd,
    });
  },

  deleteNote(id: number) {
    return requestJson<void>(`/api/notes/${id}`, { method: 'DELETE' });
  },

  mergeNotes(sourceNoteId: number, targetNoteId: number, addSeparator = true) {
    return requestJson<Note>('/api/notes/merge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sourceNoteId, targetNoteId, addSeparator }),
    });
  },

  uploadImage(file: File) {
    const fd = new FormData();
    fd.append('file', file);
    return requestJson<{ success: boolean; url: string }>('/api/upload/image', {
      method: 'POST',
      body: fd,
    });
  },

  uploadImgur(file: File, clientId: string) {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('clientId', clientId);
    return requestJson<{ success: boolean; url: string }>('/api/proxy/upload/imgur', {
      method: 'POST',
      body: fd,
    });
  },

  getStats() {
    return requestJson<Stats>('/api/stats');
  },

  getTags() {
    return requestJson<TagInfo[]>('/api/tags');
  },

  getTimeline(timezone: string) {
    return requestJson<TimelineData>(`/api/notes/timeline?timezone=${encodeURIComponent(timezone)}`);
  },

  getAttachments(page = 1) {
    return requestJson<AttachmentsResponse>(`/api/attachments?page=${page}`);
  },

  getSettings() {
    return requestJson<UserSettings>('/api/settings');
  },

  saveSettings(settings: UserSettings) {
    return requestJson<{ success: boolean }>('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
  },

  shareNote(noteId: number, body?: { expirationTtl?: number; publicId?: string }) {
    return requestJson<ShareResult & { success?: boolean }>(`/api/notes/${noteId}/share`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body ?? {}),
    });
  },

  unshareNote(noteId: number) {
    return requestJson<{ success: boolean }>(`/api/notes/${noteId}/share`, {
      method: 'DELETE',
    });
  },

  shareFile(noteId: number, fileId: string) {
    return requestJson<{ url: string }>(`/api/notes/${noteId}/files/${fileId}/share`, {
      method: 'POST',
    });
  },

  getPublicNote(publicId: string) {
    return requestJson<PublicNote>(`/api/public/note/${encodeURIComponent(publicId)}`);
  },

  // Docs APIs
  getDocsTree() {
    return requestJson<DocsNode[]>('/api/docs/tree');
  },

  getDocsNode(id: string) {
    return requestJson<DocsNode>(`/api/docs/node/${encodeURIComponent(id)}`);
  },

  createDocsNode(payload: { type: 'file' | 'folder'; title: string; parent_id?: string | null }) {
    return requestJson<DocsNode>('/api/docs/node', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  updateDocsNode(id: string, content: string) {
    return requestJson<{ success: boolean; id: string }>(`/api/docs/node/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    });
  },

  renameDocsNode(id: string, title: string) {
    return requestJson<{ success: boolean }>(`/api/docs/node/${encodeURIComponent(id)}/rename`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title }),
    });
  },

  moveDocsNode(id: string, parent_id: string | null) {
    return requestJson<{ success: boolean }>(`/api/docs/node/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ parent_id }),
    });
  },

  deleteDocsNode(id: string) {
    return requestJson<void>(`/api/docs/node/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  // MCP & Backup APIs
  getMcpToken() {
    return requestJson<{ token: string | null; endpoint: string }>('/api/mcp/token');
  },

  generateMcpToken() {
    return requestJson<{ token: string; endpoint: string }>('/api/mcp/token', {
      method: 'POST',
    });
  },

  revokeMcpToken() {
    return requestJson<{ token: null; endpoint: string }>('/api/mcp/token', {
      method: 'DELETE',
    });
  },

  exportBackup() {
    return requestJson<{
      exportedAt: string;
      version: string;
      stats: { notesCount: number; docsCount: number; tagsCount: number };
      settings: UserSettings;
      tags: TagInfo[];
      notes: Note[];
      docs: DocsNode[];
    }>('/api/export');
  },

  importBackup(payload: unknown) {
    return requestJson<{
      success: boolean;
      importedNotes: number;
      skippedNotes: number;
      importedDocs: number;
      skippedDocs: number;
    }>('/api/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  unfurlUrl(url: string) {
    return requestJson<{
      url: string;
      host: string;
      title: string;
      description: string;
      partial?: boolean;
    }>(`/api/unfurl?url=${encodeURIComponent(url)}`);
  },

  revokeAllSessions() {
    return requestJson<{
      success: boolean;
      revokedCount: number;
    }>('/api/sessions/revoke-all', {
      method: 'POST',
    });
  },
};
