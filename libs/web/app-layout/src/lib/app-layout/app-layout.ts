import { AXSelectBoxModule } from '@acorex/components/select-box';
import { AXPlatform } from '@acorex/core/platform';
import { Component, inject, signal, ViewEncapsulation } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { LanguageService, ThemeService } from '@lc/services';
import { MenuApiClient } from '@menu/shared-api-client';
import {
  applyDocumentLocale,
  type MenuLocale,
} from '@menu/ui-acorex-setup';
import { CartService } from '../cart.service';
import { PublicShellService } from '../public-shell.service';

@Component({
  selector: 'menu-web-app-layout',
  imports: [
    FormsModule,
    RouterModule,
    AXSelectBoxModule,
  ],
  templateUrl: './app-layout.html',
  styleUrl: './app-layout.css',
  encapsulation: ViewEncapsulation.None,
})
export class WebAppLayout {
  protected readonly shell = inject(PublicShellService);
  protected readonly cart = inject(CartService);
  protected readonly languageService = inject(LanguageService);
  protected readonly platform = inject(AXPlatform);
  private readonly api = inject(MenuApiClient);

  protected readonly languages: { id: MenuLocale; name: string }[] = [
    { id: 'fa-IR', name: 'فارسی' },
    { id: 'en-US', name: 'English' },
  ];

  protected readonly themes: { id: string; name: string }[] = [
    { id: 'one', name: 'تم ۱' },
    { id: 'two', name: 'تم ۲' },
    { id: 'three', name: 'تم ۳' },
  ];

  protected readonly themeService = inject(ThemeService);
  protected readonly settingsOpen = signal(false);

  protected toggleSettings() {
    this.settingsOpen.update((open) => !open);
  }

  protected closeSettings() {
    this.settingsOpen.set(false);
  }

  protected onLocaleChange(locale: MenuLocale) {
    if (!locale || locale === this.shell.locale()) {
      return;
    }
    this.shell.setLocale(locale, { userOverride: true });
    applyDocumentLocale(locale);
    this.languageService.switchLang(
      this.languageService.getLangFromLocale(locale),
    );
  }

  protected onThemeChange(theme: string) {
    if (!theme) {
      return;
    }
    this.themeService.loadTheme(theme);
  }

  protected toggleThemeMode() {
    if (this.platform.isDark()) {
      this.platform.switchLightMode();
    } else {
      this.platform.switchDarkMode();
    }
  }

  protected isFa() {
    return this.shell.locale() === 'fa-IR';
  }

  protected callWaiter() {
    const tableCode = this.shell.tableCode();
    if (!tableCode) {
      return;
    }
    this.api
      .createWaiterCall({
        restaurantSlug: this.shell.slug(),
        tableCode,
      })
      .subscribe({
        next: () =>
          this.shell.showToast(
            this.isFa() ? 'گارسون فراخوانی شد' : 'Waiter has been called',
          ),
        error: () =>
          this.shell.showToast(
            this.isFa() ? 'خطا در فراخوانی' : 'Could not call waiter',
          ),
      });
  }
}
