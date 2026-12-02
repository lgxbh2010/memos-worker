export interface FileMeta {
  id: string;
  name: string;
  size: number;
  type: string;
  public_url?: string;
}

export interface Note {
  id: number;
  content: string;
  files: FileMeta[];
  created_at: number;
  updated_at: number;
  is_pinned: number | boolean;
  is_favorited: number | boolean;
  is_archived: number | boolean;
  pics?: string | null;
  videos?: string | null;
}

export interface NotesResponse {
  notes: Note[];
  hasMore: boolean;
}

export interface Stats {
  memos: number;
  tags: number;
  oldestNoteTimestamp: number | null;
}

export interface TagInfo {
  name: string;
  count: number;
}

export interface TimelineDay {
  count: number;
}

export interface TimelineMonth {
  count: number;
  days: Record<string, TimelineDay>;
}

export interface TimelineYear {
  count: number;
  months: Record<string, TimelineMonth>;
}

export type TimelineData = Record<string, TimelineYear>;

export interface AttachmentItem {
  noteId: number;
  timestamp: number;
  type: 'image' | 'video' | 'file';
  url: string | null;
  name: string | null;
  size: number | null;
  id: string | null;
}

export interface AttachmentsResponse {
  attachments: AttachmentItem[];
  hasMore: boolean;
}

export interface UserSettings {
  showSearchBar: boolean;
  showStatsCard: boolean;
  showCalendar: boolean;
  showTags: boolean;
  showTimeline: boolean;
  showRightSidebar: boolean;
  hideEditorInWaterfall: boolean;
  showHeatmap: boolean;
  imageUploadDestination: 'local' | 'imgur';
  imgurClientId: string;
  surfaceColor: string;
  surfaceColorDark: string;
  surfaceOpacity: number;
  backgroundOpacity: number;
  backgroundImage: string;
  backgroundBlur: number;
  waterfallCardWidth: number;
  enableDateGrouping: boolean;
  telegramProxy: boolean;
  showFavorites: boolean;
  showArchive: boolean;
  enablePinning: boolean;
  enableSharing: boolean;
  showDocs: boolean;
  enableContentTruncation: boolean;
  [key: string]: unknown;
}

export interface ShareResult {
  displayUrl: string;
  rawUrl: string;
  publicId: string;
}

export interface PublicNote {
  content: string;
  files: FileMeta[];
  created_at: number;
  updated_at: number;
}

export interface DocsNode {
  id: string;
  type: 'file' | 'folder';
  title: string;
  parent_id: string | null;
  content?: string | null;
  children?: DocsNode[];
}
