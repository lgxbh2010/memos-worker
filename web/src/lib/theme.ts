export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';
export type FontStyle = 'sans' | 'serif' | 'wenkai';
export type AtmosphereId = 'raycast' | 'linear' | 'emerald' | 'daylight';

const THEME_KEY = 'memos-theme';
const FONT_KEY = 'memos-font-v6';
const ATMO_KEY = 'memos-theme-b-v7';
const LAST_DARK_ATMO_KEY = 'memos-theme-b-dark-v7';

export const ATMOSPHERE_OPTIONS: Array<{
  id: AtmosphereId;
  label: string;
  mode: ResolvedTheme;
  swatch: string;
}> = [
  { id: 'raycast', label: '曜石炽红', mode: 'dark', swatch: 'linear-gradient(135deg, #161820 0%, #ff6363 100%)' },
  { id: 'linear', label: '深空星靛', mode: 'dark', swatch: 'linear-gradient(135deg, #10121b 0%, #6e7bf2 100%)' },
  { id: 'emerald', label: '暗影松青', mode: 'dark', swatch: 'linear-gradient(135deg, #0d1512 0%, #34d399 100%)' },
  { id: 'daylight', label: '极简晨光', mode: 'light', swatch: 'linear-gradient(135deg, #f5f6f8 0%, #e04848 100%)' },
];

export const FONT_OPTIONS: Array<{ id: FontStyle; label: string; short: string }> = [
  { id: 'sans', label: '思源黑体', short: '黑' },
  { id: 'serif', label: '京华老宋', short: '宋' },
  { id: 'wenkai', label: '霞鹜文楷', short: '楷' },
];

export function getAtmosphere(): AtmosphereId {
  const raw = localStorage.getItem(ATMO_KEY);
  if (raw === 'raycast' || raw === 'linear' || raw === 'emerald' || raw === 'daylight') {
    return raw;
  }
  return 'raycast';
}

export function getLastDarkAtmosphere(): Exclude<AtmosphereId, 'daylight'> {
  const raw = localStorage.getItem(LAST_DARK_ATMO_KEY);
  if (raw === 'raycast' || raw === 'linear' || raw === 'emerald') return raw;
  return 'raycast';
}

export function applyAtmosphere(id: AtmosphereId): {
  atmosphere: AtmosphereId;
  resolvedTheme: ResolvedTheme;
} {
  localStorage.setItem(ATMO_KEY, id);
  if (id !== 'daylight') {
    localStorage.setItem(LAST_DARK_ATMO_KEY, id);
    localStorage.setItem(THEME_KEY, 'dark');
  } else {
    localStorage.setItem(THEME_KEY, 'light');
  }
  const resolvedTheme: ResolvedTheme = id === 'daylight' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-atmosphere', id);
  document.documentElement.setAttribute('data-theme', resolvedTheme);
  return { atmosphere: id, resolvedTheme };
}

export function getThemePreference(): ThemePreference {
  const raw = localStorage.getItem(THEME_KEY);
  if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  return 'dark';
}

export function resolveTheme(pref: ThemePreference): ResolvedTheme {
  if (pref === 'light' || pref === 'dark') return pref;
  return 'dark';
}

export function applyTheme(pref: ThemePreference): ResolvedTheme {
  localStorage.setItem(THEME_KEY, pref);
  const resolved = resolveTheme(pref);
  const targetAtmo: AtmosphereId = resolved === 'light' ? 'daylight' : getLastDarkAtmosphere();
  localStorage.setItem(ATMO_KEY, targetAtmo);
  document.documentElement.setAttribute('data-atmosphere', targetAtmo);
  document.documentElement.setAttribute('data-theme', resolved);
  return resolved;
}

export function cycleThemePreference(current: ThemePreference): ThemePreference {
  const resolved = resolveTheme(current);
  return resolved === 'dark' ? 'light' : 'dark';
}

export function getFontStyle(): FontStyle {
  const raw = localStorage.getItem(FONT_KEY);
  if (raw === 'sans' || raw === 'serif' || raw === 'wenkai') return raw;
  return 'sans';
}

export function applyFontStyle(font: FontStyle): FontStyle {
  localStorage.setItem(FONT_KEY, font);
  document.documentElement.setAttribute('data-font', font);
  return font;
}

export function cycleFontStyle(current: FontStyle): FontStyle {
  const order: FontStyle[] = ['sans', 'serif', 'wenkai'];
  const idx = order.indexOf(current);
  return order[(idx + 1) % order.length];
}
