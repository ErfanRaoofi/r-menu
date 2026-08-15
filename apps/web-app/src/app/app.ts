import { AXPlatform } from '@acorex/core/platform';
import { afterNextRender, Component, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { LanguageService, ThemeService } from '@lc/services';
import { DocumentBrandService } from '@menu/shared-api-client';
import { applyDocumentLocale } from '@menu/ui-acorex-setup';

@Component({
  imports: [RouterModule],
  selector: 'app-root',
  template: `<router-outlet />`,
  styles: `
    :host {
      display: block;
      height: 100dvh;
      overflow: hidden;
    }
  `,
})
export class App {
  private readonly themeService = inject(ThemeService);
  private readonly platformService = inject(AXPlatform);
  private readonly languageService = inject(LanguageService);
  private readonly documentBrand = inject(DocumentBrandService);

  constructor() {
    this.documentBrand.configureDefaults({ title: 'Menu' });

    afterNextRender(() => {
      applyDocumentLocale('fa-IR');
      this.languageService.init();
      const themeMode = localStorage.getItem('AX_THEME_MODE');
      if (!themeMode) {
        this.platformService.switchLightMode();
      } else {
        this.platformService.autoDetectThemeMode();
      }
    });
  }

  setTheme(theme: string) {
    this.themeService.loadTheme(theme);
  }
}
