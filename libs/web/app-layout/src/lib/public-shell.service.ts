import { Injectable, signal } from '@angular/core';
import type { MenuLocale } from '@menu/ui-acorex-setup';

export type PublicChromeMode = 'menu' | 'order' | 'plain';

export interface GuestRestaurantInfo {
  name: string;
  slogan: string | null;
  address: string | null;
  logoUrl: string | null;
  imageUrl: string | null;
  phoneNumbers: string[];
  mobileNumbers: string[];
  latitude: number | null;
  longitude: number | null;
}

const ORDER_STORAGE_KEY = 'guest-active-orders';

function orderKey(slug: string, tableCode?: string | null) {
  const table = tableCode?.trim();
  return table ? `${slug}::${table}` : slug;
}

function readStoredOrders(): Record<string, string> {
  if (typeof localStorage === 'undefined') {
    return {};
  }
  try {
    const raw = localStorage.getItem(ORDER_STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed = JSON.parse(raw) as Record<string, string>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeStoredOrders(map: Record<string, string>) {
  if (typeof localStorage === 'undefined') {
    return;
  }
  localStorage.setItem(ORDER_STORAGE_KEY, JSON.stringify(map));
}

@Injectable({ providedIn: 'root' })
export class PublicShellService {
  readonly restaurantName = signal<string | null>(null);
  readonly restaurantLogo = signal<string | null>(null);
  readonly restaurantInfo = signal<GuestRestaurantInfo | null>(null);
  readonly tableCode = signal<string | null>(null);
  readonly tableLabel = signal<string | null>(null);
  readonly takeaway = signal(false);
  readonly slug = signal<string>('demo-cafe');
  readonly locale = signal<MenuLocale>('fa-IR');
  readonly chromeMode = signal<PublicChromeMode>('menu');
  readonly cartOpen = signal(false);
  readonly infoOpen = signal(false);
  readonly toast = signal<string | null>(null);
  readonly activeOrderId = signal<string | null>(null);

  /** True after the visitor picks a language in the header for the current slug. */
  private localeUserOverride = false;
  private defaultsSlug: string | null = null;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  setMenuContext(input: {
    slug: string;
    restaurantName: string | null;
    restaurantLogo?: string | null;
    restaurantInfo?: GuestRestaurantInfo | null;
    tableCode: string | null;
    tableLabel?: string | null;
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
    if (input.restaurantInfo !== undefined) {
      this.restaurantInfo.set(input.restaurantInfo);
    }
    this.tableCode.set(input.tableCode);
    if (input.tableLabel !== undefined) {
      this.tableLabel.set(input.tableLabel);
    } else if (!input.tableCode) {
      this.tableLabel.set(null);
    }
    if (input.tableCode) {
      this.takeaway.set(false);
    }
    this.locale.set(input.locale);
    this.chromeMode.set('menu');
    this.syncActiveOrder(input.slug, input.tableCode);
  }

  setTable(code: string, label?: string | null) {
    this.takeaway.set(false);
    this.tableCode.set(code);
    this.tableLabel.set(label ?? null);
    this.syncActiveOrder(this.slug(), code);
  }

  setTakeaway() {
    this.takeaway.set(true);
    this.tableCode.set(null);
    this.tableLabel.set(null);
    this.syncActiveOrder(this.slug(), null);
  }

  clearTable() {
    this.takeaway.set(false);
    this.tableCode.set(null);
    this.tableLabel.set(null);
    this.syncActiveOrder(this.slug(), null);
  }

  setOrderContext(locale: MenuLocale = 'fa-IR') {
    this.locale.set(locale);
    this.chromeMode.set('order');
    this.cartOpen.set(false);
    this.infoOpen.set(false);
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

  rememberOrder(
    slug: string,
    orderId: string,
    tableCode: string | null = this.tableCode(),
  ) {
    const map = readStoredOrders();
    const key = orderKey(slug, tableCode);
    map[key] = orderId;
    // Keep legacy slug-only key in sync for older clients.
    map[slug] = orderId;
    writeStoredOrders(map);
    if (this.slug() === slug) {
      this.activeOrderId.set(orderId);
    }
  }

  clearActiveOrder(
    slug = this.slug(),
    tableCode: string | null = this.tableCode(),
  ) {
    const map = readStoredOrders();
    delete map[orderKey(slug, tableCode)];
    if (!tableCode) {
      delete map[slug];
    } else if (map[slug] === this.activeOrderId()) {
      delete map[slug];
    }
    writeStoredOrders(map);
    if (this.slug() === slug) {
      this.activeOrderId.set(null);
    }
  }

  syncActiveOrder(
    slug = this.slug(),
    tableCode: string | null = this.tableCode(),
  ) {
    const map = readStoredOrders();
    const keyed = map[orderKey(slug, tableCode)];
    this.activeOrderId.set(keyed || map[slug] || null);
  }

  toggleCart() {
    this.infoOpen.set(false);
    this.cartOpen.update((open) => !open);
  }

  openCart() {
    this.infoOpen.set(false);
    this.cartOpen.set(true);
  }

  closeCart() {
    this.cartOpen.set(false);
  }

  toggleInfo() {
    this.cartOpen.set(false);
    this.infoOpen.update((open) => !open);
  }

  closeInfo() {
    this.infoOpen.set(false);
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
    this.restaurantInfo.set(null);
    this.tableCode.set(null);
    this.tableLabel.set(null);
    this.takeaway.set(false);
    this.cartOpen.set(false);
    this.infoOpen.set(false);
    this.toast.set(null);
    this.activeOrderId.set(null);
    this.chromeMode.set('plain');
    this.localeUserOverride = false;
    this.defaultsSlug = null;
  }
}
