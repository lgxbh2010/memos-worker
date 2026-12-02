export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';
export type PaletteId = 'jade' | 'amber' | 'indigo';
export type FontStyle = 'sans' | 'wenkai' | 'serif';

const THEME_KEY = 'memos-theme';
const PALETTE_KEY = 'memos-palette';
const FONT_KEY = 'memos-font';

export const PALETTE_OPTIONS: Array<{ id: PaletteId; label: string; swatch: string }> = [
  { id: 'jade', label: '青瓷纸墨', swatch: '#0f766e' },
  { id: 'amber', label: '暖纸陶墨', swatch: '#c26d3a' },
  { id: 'indigo', label: '靛青书房', swatch: '#3b5bdb' },
];

export const FONT_OPTIONS: Array<{ id: FontStyle; label: string; short: string }> = [
  { id: 'sans', label: '现代黑体', short: '黑' },
  { id: 'wenkai', label: '霞鹜文楷', short: '楷' },
  { id: 'serif', label: '典雅宋体', short: '宋' },
];

export function getThemePreference(): ThemePreference {
  const raw = localStorage.getItem(THEME_KEY);
  if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  return 'system';
}

export function resolveTheme(pref: ThemePreference): ResolvedTheme {
  if (pref === 'light' || pref === 'dark') return pref;
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function applyTheme(pref: ThemePreference): ResolvedTheme {
  localStorage.setItem(THEME_KEY, pref);
  const resolved = resolveTheme(pref);
  document.documentElement.setAttribute('data-theme', resolved);
  return resolved;
}

export function cycleThemePreference(current: ThemePreference): ThemePreference {
  const resolved = resolveTheme(current);
  return resolved === 'dark' ? 'light' : 'dark';
}

export function getPalette(): PaletteId {
  const raw = localStorage.getItem(PALETTE_KEY);
  if (raw === 'jade' || raw === 'amber' || raw === 'indigo') return raw;
  return 'jade';
}

export function applyPalette(palette: PaletteId): PaletteId {
  localStorage.setItem(PALETTE_KEY, palette);
  document.documentElement.setAttribute('data-palette', palette);
  return palette;
}

export function getFontStyle(): FontStyle {
  const raw = localStorage.getItem(FONT_KEY);
  if (raw === 'sans' || raw === 'wenkai' || raw === 'serif') return raw;
  return 'sans';
}

export function applyFontStyle(font: FontStyle): FontStyle {
  localStorage.setItem(FONT_KEY, font);
  document.documentElement.setAttribute('data-font', font);
  return font;
}

export function cycleFontStyle(current: FontStyle): FontStyle {
  const order: FontStyle[] = ['sans', 'wenkai', 'serif'];
  const idx = order.indexOf(current);
  return order[(idx + 1) % order.length];
}
