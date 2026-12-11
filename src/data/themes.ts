import type { BgPosition, ThemeConfig, ThemePresetId } from '../types';

export const THEME_KEY = 'nurseshift_personal_theme_v3';

export interface ThemePresetMeta {
  id: Exclude<ThemePresetId, 'custom'>;
  name: string;
  swatch: string;
}

export const THEME_PRESETS: ThemePresetMeta[] = [
  { id: 'peach', name: 'Peach Milk', swatch: '#ec7d8d' },
  { id: 'sakura', name: 'Sakura Pink', swatch: '#e875a4' },
  { id: 'matcha', name: 'Matcha Latte', swatch: '#5ea58a' },
  { id: 'lilac', name: 'Lilac Dream', swatch: '#9677e8' },
  { id: 'sky', name: 'Baby Sky', swatch: '#5ba4e6' },
  { id: 'butter', name: 'Butter Cream', swatch: '#d99748' },
];

export const BG_PRESETS: Record<string, string> = {
  none: '',
  sakuraCloud: 'linear-gradient(135deg, #ffd1e3 0%, #fff4f8 52%, #f9d5ec 100%)',
  peachCream: 'linear-gradient(135deg, #ffd3c4 0%, #fff6ec 50%, #ffdfe7 100%)',
  lilacDream: 'linear-gradient(135deg, #dfd2ff 0%, #f7f3ff 50%, #d1e8ff 100%)',
};

export const BG_POS_MAP: Record<BgPosition, string> = {
  top: 'center top',
  center: 'center center',
  bottom: 'center bottom',
};

export const DEFAULT_THEME: ThemeConfig = {
  preset: 'peach',
  custom: '#ec7d8d',
  mode: 'light',
};

export function loadThemeConfig(): ThemeConfig {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          preset: parsed.preset || 'peach',
          custom: typeof parsed.custom === 'string' ? parsed.custom : '#ec7d8d',
          mode: parsed.mode === 'dark' ? 'dark' : 'light',
        };
      }
    }
  } catch {
    // Ignore storage errors
  }
  return { ...DEFAULT_THEME };
}

export function saveThemeConfig(theme: ThemeConfig): void {
  try {
    localStorage.setItem(THEME_KEY, JSON.stringify(theme));
  } catch {
    // Ignore storage errors
  }
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const c = String(hex || '').replace('#', '');
  if (c.length !== 6) return { r: 236, g: 125, b: 141 };
  return {
    r: parseInt(c.slice(0, 2), 16),
    g: parseInt(c.slice(2, 4), 16),
    b: parseInt(c.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, '0');
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
}

function relLuminance({ r, g, b }: { r: number; g: number; b: number }): number {
  const toLin = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

function darken(hex: string, amt = 0.16): string {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex(r * (1 - amt), g * (1 - amt), b * (1 - amt));
}

function lighten(hex: string, amt = 0.25): string {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt);
}

function computeContrastInk(hex: string, darkMode: boolean): string {
  let current = hex;
  for (let i = 0; i < 8; i++) {
    const lum = relLuminance(hexToRgb(current));
    if (!darkMode && lum <= 0.22) break;
    if (darkMode && lum >= 0.62) break;
    current = darkMode ? lighten(current, 0.24) : darken(current, 0.22);
  }
  return current;
}

function rgba(hex: string, a: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

const CUSTOM_THEME_VARS = [
  '--accent',
  '--accent-hover',
  '--accent-fg',
  '--accent-ink',
  '--accent-soft',
  '--accent-ring',
] as const;

export function applyThemeToDom(theme: ThemeConfig): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const dark = theme.mode === 'dark';
  root.setAttribute('data-mode', dark ? 'dark' : 'light');

  if (theme.preset === 'custom' && theme.custom) {
    root.removeAttribute('data-theme');
    const lum = relLuminance(hexToRgb(theme.custom));
    const fg = lum > 0.48 ? '#241a1d' : '#ffffff';
    const ink = computeContrastInk(theme.custom, dark);
    root.style.setProperty('--accent', theme.custom);
    root.style.setProperty(
      '--accent-hover',
      lum > 0.48 ? darken(theme.custom, 0.14) : darken(theme.custom, 0.16)
    );
    root.style.setProperty('--accent-fg', fg);
    root.style.setProperty('--accent-ink', ink);
    root.style.setProperty('--accent-soft', rgba(theme.custom, dark ? 0.2 : 0.11));
    root.style.setProperty('--accent-ring', rgba(theme.custom, 0.25));
  } else {
    CUSTOM_THEME_VARS.forEach((k) => root.style.removeProperty(k));
    root.setAttribute('data-theme', theme.preset || 'peach');
  }

  // Update PWA / browser status-bar theme-color to blend seamlessly with top canvas
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    const lightTopTints: Record<string, string> = {
      peach: '#fce8ec',
      sakura: '#fde9f2',
      matcha: '#e8f6ef',
      lilac: '#f0eaff',
      sky: '#e7f3ff',
      butter: '#fdf3df',
    };
    const color = dark
      ? '#17131e'
      : theme.preset === 'custom'
        ? lighten(theme.custom || '#ec7d8d', 0.78)
        : lightTopTints[theme.preset || 'peach'] || '#fce8ec';
    metaTheme.setAttribute('content', color);
  }

  saveThemeConfig(theme);
}
