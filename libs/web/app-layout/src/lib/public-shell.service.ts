import { Injectable, signal } from '@angular/core';
import type { MenuLocale } from '@menu/ui-acorex-setup';

export type PublicChromeMode = 'menu' | 'order' | 'plain';

@Injectable({ providedIn: 'root' })
export class PublicShellService {
  readonly restaurantName = signal<string | null>(null);
  readonly restaurantLogo = signal<string | null>(null);
  readonly tableCode = signal<string | null>(null);
  readonly slug = signal<string>('demo-cafe');
  readonly locale = signal<MenuLocale>('fa-IR');
  readonly chromeMode = signal<PublicChromeMode>('menu');
  readonly cartOpen = signal(false);
  readonly toast = signal<string | null>(null);

  /** True after the visitor picks a language in the header for the current slug. */
  private localeUserOverride = false;
  private defaultsSlug: string | null = null;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  setMenuContext(input: {
    slug: string;
    restaurantName: string | null;
    restaurantLogo?: string | null;
    tableCode: string | null;
    locale: MenuLocale;
  }) {
    if (this.slug() !== input.slug) {
      this.localeUserOverride = false;
      this.defaultsSlug = null;
    }
    this.slug.set(input.slug);
    this.restaurantName.set(input.restaurantName);
    if (input.restaurantLogo !== undefined) {
      this.restaurantLogo.set(input.restaurantLogo);
    }
    this.tableCode.set(input.tableCode);
    this.locale.set(input.locale);
    this.chromeMode.set('menu');
  }

  setOrderContext(locale: MenuLocale = 'fa-IR') {
    this.locale.set(locale);
    this.chromeMode.set('order');
    this.cartOpen.set(false);
  }

  setLocale(locale: MenuLocale, options?: { userOverride?: boolean }) {
    if (options?.userOverride) {
      this.localeUserOverride = true;
    }
    this.locale.set(locale);
  }

  /** Apply restaurant locale once per slug until the visitor overrides language. */
  applyRestaurantDefaults(input: {
    slug: string;
    localeDefault: MenuLocale;
  }): { localeChanged: boolean } {
    if (this.defaultsSlug === input.slug) {
      return { localeChanged: false };
    }
    this.defaultsSlug = input.slug;

    if (this.localeUserOverride || this.locale() === input.localeDefault) {
      return { localeChanged: false };
    }

    this.locale.set(input.localeDefault);
    return { localeChanged: true };
  }

  toggleCart() {
    this.cartOpen.update((open) => !open);
  }

  openCart() {
    this.cartOpen.set(true);
  }

  closeCart() {
    this.cartOpen.set(false);
  }

  showToast(message: string) {
    this.toast.set(message);
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
    }
    this.toastTimer = setTimeout(() => this.toast.set(null), 2200);
  }

  clear() {
    this.restaurantName.set(null);
    this.restaurantLogo.set(null);
    this.tableCode.set(null);
    this.cartOpen.set(false);
    this.toast.set(null);
    this.chromeMode.set('plain');
    this.localeUserOverride = false;
    this.defaultsSlug = null;
  }
}
