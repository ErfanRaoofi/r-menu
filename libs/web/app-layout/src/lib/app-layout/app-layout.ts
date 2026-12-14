import { AXPlatform } from '@acorex/core/platform';
import { Component, computed, inject, signal, ViewEncapsulation } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { LanguageService, ThemeService } from '@lc/services';
import { MenuApiClient } from '@menu/shared-api-client';
import { normalizeStringList } from '@menu/shared-domain';
import {
  applyDocumentLocale,
  type MenuLocale,
} from '@menu/ui-acorex-setup';
import { CartService } from '../cart.service';
import { guestCopy } from '../guest-copy';
import { PublicShellService } from '../public-shell.service';

@Component({
  selector: 'menu-web-app-layout',
  imports: [RouterModule],
  templateUrl: './app-layout.html',
  styleUrl: './app-layout.css',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'block h-full' },
})
export class WebAppLayout {
  protected readonly shell = inject(PublicShellService);
  protected readonly cart = inject(CartService);
  protected readonly languageService = inject(LanguageService);
  protected readonly platform = inject(AXPlatform);
  protected readonly themeService = inject(ThemeService);
  private readonly api = inject(MenuApiClient);
  private readonly router = inject(Router);

  protected readonly languages: { id: MenuLocale; name: string }[] = [
    { id: 'fa-IR', name: 'فارسی' },
    { id: 'en-US', name: 'English' },
  ];

  protected readonly copy = computed(() => guestCopy(this.shell.locale()));
  protected readonly settingsOpen = signal(false);
  protected readonly callingWaiter = signal(false);

  constructor() {
    this.shell.syncActiveOrder();
  }

  protected readonly themes = computed(() => {
    const text = this.copy();
    return [
      { id: 'one', name: text.themeOne },
      { id: 'two', name: text.themeTwo },
      { id: 'three', name: text.themeThree },
    ];
  });

  protected readonly phones = computed(() => {
    const info = this.shell.restaurantInfo();
    if (!info) {
      return [];
    }
    return [
      ...normalizeStringList(info.phoneNumbers),
      ...normalizeStringList(info.mobileNumbers),
    ];
  });

  protected readonly mapHref = computed(() => {
    const info = this.shell.restaurantInfo();
    if (!info) {
      return null;
    }
    if (info.latitude != null && info.longitude != null) {
      return `https://www.google.com/maps?q=${info.latitude},${info.longitude}`;
    }
    if (info.address) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(info.address)}`;
    }
    return null;
  });

  protected toggleSettings() {
    this.shell.closeInfo();
    this.settingsOpen.update((open) => !open);
  }

  protected closeSettings() {
    this.settingsOpen.set(false);
  }

  protected toggleInfo() {
    this.closeSettings();
    this.shell.toggleInfo();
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

  protected callWaiter() {
    const tableCode = this.shell.tableCode();
    if (!tableCode || this.callingWaiter()) {
      return;
    }
    this.callingWaiter.set(true);
    this.api
      .createWaiterCall({
        restaurantSlug: this.shell.slug(),
        tableCode,
      })
      .subscribe({
        next: () => {
          this.callingWaiter.set(false);
          this.shell.showToast(
            this.copy().waiterCalledForTable(this.tableDisplay() || tableCode),
          );
        },
        error: () => {
          this.callingWaiter.set(false);
          this.shell.showToast(this.copy().waiterError);
        },
      });
  }

  protected openActiveOrder() {
    this.closeSettings();
    this.shell.closeInfo();
    const slug = this.shell.slug();
    const tableCode = this.shell.tableCode();
    const fallbackId = this.shell.activeOrderId();

    if (tableCode) {
      this.api.getActivePublicOrder(slug, tableCode).subscribe({
        next: (order) => {
          if (order?.id) {
            this.shell.rememberOrder(slug, order.id, tableCode);
            void this.router.navigate(['/order', order.id]);
            return;
          }
          if (fallbackId) {
            void this.router.navigate(['/order', fallbackId]);
          }
        },
        error: () => {
          if (fallbackId) {
            void this.router.navigate(['/order', fallbackId]);
          }
        },
      });
      return;
    }

    if (!fallbackId) {
      return;
    }
    void this.router.navigate(['/order', fallbackId]);
  }

  protected tableDisplay() {
    const label = this.shell.tableLabel();
    const code = this.shell.tableCode();
    if (!code) {
      return null;
    }
    return label && label !== code ? `${label} (${code})` : code;
  }
}
