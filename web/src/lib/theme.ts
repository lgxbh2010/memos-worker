export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';
export type FontStyle = 'sans' | 'serif' | 'wenkai';
export type AtmosphereId = 'mist' | 'apricot' | 'celadon' | 'aurora';

const THEME_KEY = 'memos-theme';
const FONT_KEY = 'memos-font-v6';
const ATMO_KEY = 'memos-atmosphere-v6';
const LAST_LIGHT_ATMO_KEY = 'memos-atmosphere-light-v6';

export const ATMOSPHERE_OPTIONS: Array<{
  id: AtmosphereId;
  label: string;
  mode: ResolvedTheme;
  swatch: string;
}> = [
  { id: 'mist', label: '晨雾白玉', mode: 'light', swatch: 'linear-gradient(135deg, #dce6f5 0%, #f6e7dc 100%)' },
  { id: 'apricot', label: '暖杏晨光', mode: 'light', swatch: 'linear-gradient(135deg, #f8e1cc 0%, #f4ede3 100%)' },
  { id: 'celadon', label: '青瓷微雨', mode: 'light', swatch: 'linear-gradient(135deg, #d7ebe2 0%, #ecefe6 100%)' },
  { id: 'aurora', label: '极光暗夜', mode: 'dark', swatch: 'linear-gradient(135deg, #1b2842 0%, #261b2f 100%)' },
];

export const FONT_OPTIONS: Array<{ id: FontStyle; label: string; short: string }> = [
  { id: 'sans', label: '思源黑体', short: '黑' },
  { id: 'serif', label: '京华老宋', short: '宋' },
  { id: 'wenkai', label: '霞鹜文楷', short: '楷' },
];

export function getAtmosphere(): AtmosphereId {
  const raw = localStorage.getItem(ATMO_KEY);
  if (raw === 'mist' || raw === 'apricot' || raw === 'celadon' || raw === 'aurora') {
    return raw;
  }
  const resolved = resolveTheme(getThemePreference());
  return resolved === 'dark' ? 'aurora' : 'mist';
}

export function getLastLightAtmosphere(): Exclude<AtmosphereId, 'aurora'> {
  const raw = localStorage.getItem(LAST_LIGHT_ATMO_KEY);
  if (raw === 'mist' || raw === 'apricot' || raw === 'celadon') return raw;
  return 'mist';
}

export function applyAtmosphere(id: AtmosphereId): {
  atmosphere: AtmosphereId;
  resolvedTheme: ResolvedTheme;
} {
  localStorage.setItem(ATMO_KEY, id);
  if (id !== 'aurora') {
    localStorage.setItem(LAST_LIGHT_ATMO_KEY, id);
    localStorage.setItem(THEME_KEY, 'light');
  } else {
    localStorage.setItem(THEME_KEY, 'dark');
  }
  const resolvedTheme: ResolvedTheme = id === 'aurora' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-atmosphere', id);
  document.documentElement.setAttribute('data-theme', resolvedTheme);
  return { atmosphere: id, resolvedTheme };
}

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
  const targetAtmo: AtmosphereId = resolved === 'dark' ? 'aurora' : getLastLightAtmosphere();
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
