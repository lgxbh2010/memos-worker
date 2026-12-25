export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';
export type FontStyle = 'sans' | 'serif' | 'wenkai';
export type AtmosphereId = 'paper' | 'slate' | 'midnight';
export type DensityMode = 'comfortable' | 'compact';

const THEME_KEY = 'memos-theme';
const FONT_KEY = 'memos-font-v10';
const ATMO_KEY = 'memos-theme-c-v8';
const LAST_LIGHT_ATMO_KEY = 'memos-theme-c-light-v8';
const DENSITY_KEY = 'memos-density-v13';

export const DENSITY_OPTIONS: Array<{ id: DensityMode; label: string; desc: string }> = [
  { id: 'comfortable', label: '舒展标准', desc: '呼吸感留白，适合沉浸阅读' },
  { id: 'compact', label: '紧凑高密', desc: '同屏容纳更多卡片与清单' },
];

export const ATMOSPHERE_OPTIONS: Array<{
  id: AtmosphereId;
  label: string;
  mode: ResolvedTheme;
  swatch: string;
}> = [
  { id: 'paper', label: '书房素宣', mode: 'light', swatch: 'linear-gradient(135deg, #62666e 0%, #2d5da1 100%)' },
  { id: 'slate', label: '晴雾微蓝', mode: 'light', swatch: 'linear-gradient(135deg, #edf1f6 0%, #2563eb 100%)' },
  { id: 'midnight', label: '静夜墨蓝', mode: 'dark', swatch: 'linear-gradient(135deg, #0e1118 0%, #f06449 100%)' },
];

export const FONT_OPTIONS: Array<{ id: FontStyle; label: string; short: string }> = [
  { id: 'sans', label: '微软雅黑', short: '雅' },
  { id: 'serif', label: '京华老宋', short: '宋' },
  { id: 'wenkai', label: '霞鹜文楷', short: '楷' },
];

export function getAtmosphere(): AtmosphereId {
  const raw = localStorage.getItem(ATMO_KEY);
  if (raw === 'paper' || raw === 'slate' || raw === 'midnight') {
    return raw;
  }
  return 'paper';
}

export function getLastLightAtmosphere(): Exclude<AtmosphereId, 'midnight'> {
  const raw = localStorage.getItem(LAST_LIGHT_ATMO_KEY);
  if (raw === 'paper' || raw === 'slate') return raw;
  return 'paper';
}

export function applyAtmosphere(id: AtmosphereId): {
  atmosphere: AtmosphereId;
  resolvedTheme: ResolvedTheme;
} {
  localStorage.setItem(ATMO_KEY, id);
  if (id !== 'midnight') {
    localStorage.setItem(LAST_LIGHT_ATMO_KEY, id);
    localStorage.setItem(THEME_KEY, 'light');
  } else {
    localStorage.setItem(THEME_KEY, 'dark');
  }
  const resolvedTheme: ResolvedTheme = id === 'midnight' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-atmosphere', id);
  document.documentElement.setAttribute('data-theme', resolvedTheme);
  return { atmosphere: id, resolvedTheme };
}

export function getThemePreference(): ThemePreference {
  const raw = localStorage.getItem(THEME_KEY);
  if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  return 'light';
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
  const targetAtmo: AtmosphereId =
    resolved === 'dark' ? 'midnight' : getLastLightAtmosphere();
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

export function getDensityMode(): DensityMode {
  if (typeof localStorage === 'undefined') return 'comfortable';
  const raw = localStorage.getItem(DENSITY_KEY);
  return raw === 'compact' ? 'compact' : 'comfortable';
}

export function applyDensityMode(mode: DensityMode): DensityMode {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(DENSITY_KEY, mode);
  }
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-density', mode);
  }
  return mode;
}
