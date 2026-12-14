import { AXPlatform } from '@acorex/core/platform';
import { afterNextRender, Component, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { LanguageService, ThemeService } from '@lc/services';
import { AdminRealtimeService } from '@menu/app-layout';
import {
  DocumentBrandService,
  RestaurantContextService,
} from '@menu/shared-api-client';
import { applyDocumentLocale } from '@menu/ui-acorex-setup';

@Component({
  imports: [RouterModule],
  selector: 'app-root',
  template: `<router-outlet />`,
})
export class App {
  protected title = 'health-club-mobile-app';
  private themeService = inject(ThemeService);
  private readonly documentBrand = inject(DocumentBrandService);
  private readonly restaurantCtx = inject(RestaurantContextService);
  platformService = inject(AXPlatform);
  languageService = inject(LanguageService);
  private readonly _realtime = inject(AdminRealtimeService);

  constructor() {
    this.documentBrand.configureDefaults({ title: 'Menu Admin' });

    afterNextRender(() => {
      this.documentBrand.applyFromRestaurant(this.restaurantCtx.restaurant());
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
