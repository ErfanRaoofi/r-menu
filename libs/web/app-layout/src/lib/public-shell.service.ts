import { Injectable, signal } from '@angular/core';
import type { MenuLocale } from '@menu/ui-acorex-setup';

export type PublicChromeMode = 'menu' | 'order' | 'plain';

@Injectable({ providedIn: 'root' })
export class PublicShellService {
  readonly restaurantName = signal<string | null>(null);
  readonly tableCode = signal<string | null>(null);
  readonly slug = signal<string>('demo-cafe');
  readonly locale = signal<MenuLocale>('fa-IR');
  readonly chromeMode = signal<PublicChromeMode>('menu');
  readonly cartOpen = signal(false);
  readonly toast = signal<string | null>(null);

  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  setMenuContext(input: {
    slug: string;
    restaurantName: string | null;
    tableCode: string | null;
    locale: MenuLocale;
  }) {
    this.slug.set(input.slug);
    this.restaurantName.set(input.restaurantName);
    this.tableCode.set(input.tableCode);
    this.locale.set(input.locale);
    this.chromeMode.set('menu');
  }

  setOrderContext(locale: MenuLocale = 'fa-IR') {
    this.locale.set(locale);
    this.chromeMode.set('order');
    this.cartOpen.set(false);
  }

  setLocale(locale: MenuLocale) {
    this.locale.set(locale);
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
    this.tableCode.set(null);
    this.cartOpen.set(false);
    this.toast.set(null);
    this.chromeMode.set('plain');
  }
}
