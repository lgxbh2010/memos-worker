export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';
export type FontStyle = 'sans' | 'wenkai' | 'serif';

const THEME_KEY = 'memos-theme';
const FONT_KEY = 'memos-font-v4';

export const FONT_OPTIONS: Array<{ id: FontStyle; label: string; short: string }> = [
  { id: 'wenkai', label: '霞鹜文楷', short: '楷' },
  { id: 'sans', label: '现代黑体', short: '黑' },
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

export function getFontStyle(): FontStyle {
  const raw = localStorage.getItem(FONT_KEY);
  if (raw === 'sans' || raw === 'wenkai' || raw === 'serif') return raw;
  return 'wenkai';
}

export function applyFontStyle(font: FontStyle): FontStyle {
  localStorage.setItem(FONT_KEY, font);
  document.documentElement.setAttribute('data-font', font);
  return font;
}

export function cycleFontStyle(current: FontStyle): FontStyle {
  const order: FontStyle[] = ['wenkai', 'sans', 'serif'];
  const idx = order.indexOf(current);
  return order[(idx + 1) % order.length];
}
