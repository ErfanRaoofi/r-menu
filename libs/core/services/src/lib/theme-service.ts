import { AXPlatform } from '@acorex/core/platform';
import { isPlatformBrowser } from '@angular/common';
import {
  afterNextRender,
  inject,
  Injectable,
  PLATFORM_ID,
  signal,
} from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  platformService = inject(AXPlatform);
  platformId = inject(PLATFORM_ID);

  private themeLinkElement: HTMLLinkElement | null = null;
  private themeModeReady = false;
  readonly currentTheme = signal('one');

  constructor() {
    afterNextRender(() => {
      if (!this.themeModeReady) {
        this.themeModeReady = true;
        const themeMode = localStorage.getItem('AX_THEME_MODE');
        if (!themeMode) {
          this.platformService.switchLightMode();
        } else {
          this.platformService.autoDetectThemeMode();
        }
      }

      const savedTheme = localStorage.getItem('theme');
      this.loadTheme(savedTheme || this.currentTheme());
    });
  }

  loadTheme(theme: string) {
    if (!theme) {
      return;
    }

    const nextHref = `assets/themes/${theme}.css`;

    if (!this.themeLinkElement) {
      const existing = document.getElementById(
        'theme-link',
      ) as HTMLLinkElement | null;
      this.themeLinkElement = existing ?? document.createElement('link');
      this.themeLinkElement.rel = 'stylesheet';
      this.themeLinkElement.id = 'theme-link';
      if (!existing) {
        document.head.appendChild(this.themeLinkElement);
      }
    }

    // Skip re-assigning the same href — forces stylesheet re-apply / FOUC.
    if (
      this.currentTheme() === theme &&
      this.themeLinkElement.getAttribute('href') === nextHref
    ) {
      return;
    }

    this.currentTheme.set(theme);
    this.themeLinkElement.href = nextHref;
    localStorage.setItem('theme', theme);
  }

  getCurrentTheme(): string {
    if (isPlatformBrowser(this.platformId)) {
      return localStorage.getItem('theme') || this.currentTheme();
    }
    return this.currentTheme();
  }
}
