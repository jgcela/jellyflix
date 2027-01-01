export type Theme = 'blanco' | 'noche';

const KEY = 'fam-theme';
const THEME_COLOR: Record<Theme, string> = { blanco: '#FFFFFF', noche: '#10191E' };

export function storedTheme(): Theme {
  return localStorage.getItem(KEY) === 'blanco' ? 'blanco' : 'noche';
}

/** Apply a theme to the document and keep the browser chrome colour in step. */
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
}

export function saveTheme(theme: Theme): void {
  localStorage.setItem(KEY, theme);
  applyTheme(theme);
}
