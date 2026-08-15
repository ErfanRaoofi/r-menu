import { ApplicationConfig } from '@angular/core';
import { provideHttpClient, withFetch } from '@angular/common/http';

export type MenuLocale = 'fa-IR' | 'en-US';
export type MenuThemeKey = 'one' | 'two' | 'three';

export function applyDocumentLocale(locale: MenuLocale) {
  if (typeof document === 'undefined') {
    return;
  }
  document.documentElement.lang = locale.startsWith('fa') ? 'fa' : 'en';
  document.documentElement.dir = locale.startsWith('fa') ? 'rtl' : 'ltr';
}

export function resolveMenuLocale(value?: string | null): MenuLocale {
  return value === 'en-US' ? 'en-US' : 'fa-IR';
}

export function resolveMenuTheme(value?: string | null): MenuThemeKey {
  switch (value) {
    case 'two':
    case 'modern':
      return 'two';
    case 'three':
    case 'night':
      return 'three';
    case 'one':
    case 'classic':
    default:
      return 'one';
  }
}

export function applyDocumentTheme(themeKey: string) {
  if (typeof document === 'undefined') {
    return;
  }
  // Color theme CSS is loaded by ThemeService; dark/light is AXPlatform.
  document.documentElement.dataset['theme'] = resolveMenuTheme(themeKey);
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
