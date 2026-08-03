import { ApplicationConfig } from '@angular/core';
import { provideHttpClient, withFetch } from '@angular/common/http';

export type MenuLocale = 'fa-IR' | 'en-US';
export type MenuThemeKey = 'classic' | 'modern' | 'night';

export function applyDocumentLocale(locale: MenuLocale) {
  if (typeof document === 'undefined') {
    return;
  }
  document.documentElement.lang = locale.startsWith('fa') ? 'fa' : 'en';
  document.documentElement.dir = locale.startsWith('fa') ? 'rtl' : 'ltr';
}

export function applyDocumentTheme(themeKey: MenuThemeKey) {
  if (typeof document === 'undefined') {
    return;
  }
  document.documentElement.dataset['theme'] = themeKey;
  document.documentElement.classList.toggle('ax-dark', themeKey === 'night');
}

export function applyBrandColors(colors?: Record<string, string> | null) {
  if (typeof document === 'undefined' || !colors) {
    return;
  }
  const root = document.documentElement;
  if (colors['primary']) {
    root.style.setProperty('--color-brand', colors['primary']);
  }
  if (colors['secondary']) {
    root.style.setProperty('--color-brand-secondary', colors['secondary']);
  }
  if (colors['accent']) {
    root.style.setProperty('--color-brand-accent', colors['accent']);
  }
}

export function provideMenuUi(): ApplicationConfig['providers'] {
  return [provideHttpClient(withFetch())];
}
