import { CurrencyPipe, NgFor, NgIf, isPlatformBrowser } from '@angular/common';
import {
  Component,
  OnInit,
  PLATFORM_ID,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MenuApiClient } from '@menu/shared-api-client';
import {
  resolveCategoryImageUrl,
  type MenuItemDto,
  type PublicMenuDto,
} from '@menu/shared-domain';
import {
  applyBrandColors,
  applyDocumentLocale,
  applyDocumentTheme,
  type MenuLocale,
  type MenuThemeKey,
} from '@menu/ui-acorex-setup';
import { CartService } from '../services/cart.service';

@Component({
  selector: 'app-menu-page',
  standalone: true,
  imports: [NgIf, NgFor, CurrencyPipe, FormsModule],
  template: `
    <div class="mx-auto max-w-5xl px-4 pb-28 pt-6" *ngIf="menu() as m">
      <header class="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="text-sm uppercase tracking-[0.2em] text-[var(--color-brand-secondary)]">
            Menu
          </p>
          <h1 class="mt-2 font-[family-name:var(--font-display)] text-4xl font-bold text-[var(--color-brand)] md:text-5xl">
            {{ m.restaurant.name }}
          </h1>
          <p class="mt-2 max-w-xl text-base opacity-80" *ngIf="tableCode()">
            {{ locale() === 'fa-IR' ? 'میز' : 'Table' }} {{ tableCode() }}
          </p>
        </div>

        <div class="flex flex-wrap gap-2">
          <select
            class="rounded-lg border border-black/10 bg-white/70 px-3 py-2 text-sm backdrop-blur"
            [ngModel]="locale()"
            (ngModelChange)="setLocale($event)"
          >
            <option value="fa-IR">فارسی</option>
            <option value="en-US">English</option>
          </select>
          <select
            class="rounded-lg border border-black/10 bg-white/70 px-3 py-2 text-sm backdrop-blur"
            [ngModel]="theme()"
            (ngModelChange)="setTheme($event)"
          >
            <option value="classic">Classic</option>
            <option value="modern">Modern</option>
            <option value="night">Night</option>
          </select>
          <button
            *ngIf="tableCode()"
            type="button"
            class="rounded-lg bg-[var(--color-brand)] px-4 py-2 text-sm font-semibold text-white"
            (click)="callWaiter()"
          >
            {{ locale() === 'fa-IR' ? 'فراخوانی گارسون' : 'Call waiter' }}
          </button>
        </div>
      </header>

      <p *ngIf="message()" class="mb-4 rounded-lg bg-black/5 px-3 py-2 text-sm">
        {{ message() }}
      </p>

      <section *ngFor="let category of m.categories" class="mb-10">
        <div class="mb-4 flex items-center gap-3 border-b border-black/10 pb-2">
          <img
            [src]="categoryImage(category.imageUrl)"
            [alt]="category.name"
            class="h-12 w-12 rounded-lg object-cover"
          />
          <h2 class="text-2xl font-semibold">
            {{ category.name }}
          </h2>
        </div>
        <div class="grid gap-4 md:grid-cols-2">
          <article
            *ngFor="let item of category.items"
            class="flex flex-col justify-between gap-3 border-b border-black/5 pb-4"
          >
            <div>
              <div class="flex items-start justify-between gap-3">
                <h3 class="text-lg font-semibold">{{ item.name }}</h3>
                <span class="whitespace-nowrap font-medium text-[var(--color-brand)]">
                  {{ item.price | currency: 'IRR':'symbol-narrow':'1.0-0' }}
                </span>
              </div>
              <p class="mt-1 text-sm opacity-75" *ngIf="item.description">
                {{ item.description }}
              </p>
            </div>
            <button
              type="button"
              class="self-start rounded-md border border-[var(--color-brand)] px-3 py-1.5 text-sm text-[var(--color-brand)] transition hover:bg-[var(--color-brand)] hover:text-white"
              (click)="addToCart(item)"
            >
              {{ locale() === 'fa-IR' ? 'افزودن' : 'Add' }}
            </button>
          </article>
        </div>
      </section>

      <aside
        *ngIf="cart.count() > 0"
        class="fixed inset-x-0 bottom-0 border-t border-black/10 bg-white/90 px-4 py-3 backdrop-blur"
      >
        <div class="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div>
            <p class="text-sm opacity-70">
              {{ cart.count() }}
              {{ locale() === 'fa-IR' ? 'آیتم' : 'items' }}
            </p>
            <p class="font-semibold">
              {{ cart.total() | currency: 'IRR':'symbol-narrow':'1.0-0' }}
            </p>
          </div>
          <button
            type="button"
            class="rounded-lg bg-[var(--color-brand-accent)] px-5 py-2.5 font-semibold text-white"
            (click)="submitOrder()"
          >
            {{ locale() === 'fa-IR' ? 'ثبت سفارش' : 'Place order' }}
          </button>
        </div>
      </aside>
    </div>

    <div *ngIf="!menu() && !error()" class="mx-auto max-w-lg px-4 py-20 text-center opacity-70">
      {{ locale() === 'fa-IR' ? 'در حال بارگذاری منو...' : 'Loading menu...' }}
    </div>

    <div *ngIf="error()" class="mx-auto max-w-lg px-4 py-20 text-center">
      <p class="text-lg">{{ error() }}</p>
    </div>
  `,
})
export class MenuPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(MenuApiClient);
  private readonly platformId = inject(PLATFORM_ID);
  readonly cart = inject(CartService);

  readonly menu = signal<PublicMenuDto | null>(null);
  readonly locale = signal<MenuLocale>('fa-IR');
  readonly theme = signal<MenuThemeKey>('classic');
  readonly tableCode = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  private slug = 'demo-cafe';

  ngOnInit() {
    this.slug = this.route.snapshot.paramMap.get('slug') || 'demo-cafe';
    this.tableCode.set(this.route.snapshot.paramMap.get('tableCode'));
    if (isPlatformBrowser(this.platformId)) {
      this.load();
    }
  }

  setLocale(locale: MenuLocale) {
    this.locale.set(locale);
    applyDocumentLocale(locale);
    this.load();
  }

  setTheme(theme: MenuThemeKey) {
    this.theme.set(theme);
    applyDocumentTheme(theme);
  }

  categoryImage(imageUrl: string | null | undefined) {
    return resolveCategoryImageUrl(imageUrl);
  }

  addToCart(item: MenuItemDto) {
    this.cart.add(item);
    this.message.set(
      this.locale() === 'fa-IR' ? 'به سبد اضافه شد' : 'Added to cart',
    );
  }

  callWaiter() {
    const tableCode = this.tableCode();
    if (!tableCode) {
      return;
    }
    this.api
      .createWaiterCall({
        restaurantSlug: this.slug,
        tableCode,
      })
      .subscribe({
        next: () =>
          this.message.set(
            this.locale() === 'fa-IR'
              ? 'گارسون فراخوانی شد'
              : 'Waiter has been called',
          ),
        error: () =>
          this.message.set(
            this.locale() === 'fa-IR'
              ? 'خطا در فراخوانی'
              : 'Could not call waiter',
          ),
      });
  }

  submitOrder() {
    const lines = this.cart.lines();
    if (!lines.length) {
      return;
    }
    this.api
      .createOrder({
        restaurantSlug: this.slug,
        tableCode: this.tableCode() || undefined,
        items: lines.map((l) => ({
          menuItemId: l.menuItem.id,
          quantity: l.quantity,
          optionIds: l.optionIds,
        })),
      })
      .subscribe({
        next: (order) => {
          this.cart.clear();
          this.router.navigate(['/order', order.id]);
        },
        error: () =>
          this.message.set(
            this.locale() === 'fa-IR'
              ? 'ثبت سفارش ناموفق بود'
              : 'Order failed',
          ),
      });
  }

  private load() {
    this.api.getPublicMenu(this.slug, this.locale()).subscribe({
      next: (menu) => {
        this.menu.set(menu);
        this.error.set(null);
        const theme = (menu.restaurant.themeKey || 'classic') as MenuThemeKey;
        this.theme.set(theme);
        applyDocumentTheme(theme);
        applyDocumentLocale(this.locale());
        applyBrandColors(
          (menu.restaurant.brandColors as Record<string, string>) || null,
        );
      },
      error: () => {
        this.error.set(
          this.locale() === 'fa-IR'
            ? 'منو پیدا نشد — آیا API روی پورت 3000 اجراست؟'
            : 'Menu not found — is the API running on port 3000?',
        );
      },
    });
  }
}
