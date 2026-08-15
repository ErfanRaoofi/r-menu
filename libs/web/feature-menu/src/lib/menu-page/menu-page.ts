import {
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DecimalPipe, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { AXLoadingComponent } from '@acorex/components/loading';
import { LanguageService, ThemeService } from '@lc/services';
import { DocumentBrandService, MenuApiClient } from '@menu/shared-api-client';
import {
  CategoryGroup,
  CATEGORY_GROUP_ORDER,
  categoryGroupLabel,
  compareCategoryGroups,
  normalizeStringList,
  resolveCategoryImageUrl,
  resolveMediaUrl,
  type CategoryDto,
  type MenuItemDto,
  type PublicMenuDto,
  type RestaurantDto,
} from '@menu/shared-domain';
import {
  applyBrandColors,
  applyDocumentLocale,
  applyDocumentTheme,
  resolveMenuLocale,
  resolveMenuTheme,
  type MenuLocale,
  type MenuThemeKey,
} from '@menu/ui-acorex-setup';
import {
  CartService,
  PublicShellService,
} from '@menu/web-app-layout';

interface MenuSectionGroup {
  key: CategoryGroup;
  label: string;
  categories: Array<CategoryDto & { items: MenuItemDto[] }>;
}

@Component({
  selector: 'menu-menu-page',
  standalone: true,
  imports: [DecimalPipe, AXLoadingComponent],
  templateUrl: './menu-page.html',
  styleUrl: './menu-page.css',
})
export class MenuPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(MenuApiClient);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly languageService = inject(LanguageService);
  private readonly themeService = inject(ThemeService);
  private readonly documentBrand = inject(DocumentBrandService);
  private readonly destroyRef = inject(DestroyRef);
  readonly cart = inject(CartService);
  readonly shell = inject(PublicShellService);

  private readonly menuMain = viewChild<ElementRef<HTMLElement>>('menuMain');
  private readonly timelineTrack =
    viewChild<ElementRef<HTMLElement>>('timelineTrack');

  readonly menu = signal<PublicMenuDto | null>(null);
  readonly theme = signal<MenuThemeKey>('one');
  readonly error = signal<string | null>(null);
  readonly submitting = signal(false);
  readonly activeCategoryId = signal<string>('');
  private readonly slug = signal('demo-cafe');
  private scrollingToCategory = false;
  private scrollUnlockTimer: ReturnType<typeof setTimeout> | null = null;

  readonly sectionGroups = computed((): MenuSectionGroup[] => {
    const menu = this.menu();
    if (!menu) {
      return [];
    }
    const locale = this.shell.locale();
    const byGroup = new Map<CategoryGroup, MenuSectionGroup>();
    for (const key of CATEGORY_GROUP_ORDER) {
      byGroup.set(key, {
        key,
        label: categoryGroupLabel(key, locale),
        categories: [],
      });
    }
    const sorted = [...menu.categories].sort((a, b) => {
      const byG = compareCategoryGroups(
        a.menuGroup || CategoryGroup.RESTAURANT,
        b.menuGroup || CategoryGroup.RESTAURANT,
      );
      return byG !== 0 ? byG : a.sortOrder - b.sortOrder;
    });
    for (const category of sorted) {
      const key =
        (category.menuGroup as CategoryGroup) || CategoryGroup.RESTAURANT;
      const bucket = byGroup.get(key);
      if (bucket) {
        bucket.categories.push(category);
      } else {
        byGroup.set(key, {
          key,
          label: categoryGroupLabel(key, locale),
          categories: [category],
        });
      }
    }
    return [...byGroup.values()].filter((g) => g.categories.length > 0);
  });

  constructor() {
    effect(() => {
      const slug = this.slug();
      const locale = this.shell.locale();
      if (!isPlatformBrowser(this.platformId)) {
        return;
      }
      untracked(() => this.load(slug, locale));
    });
  }

  ngOnInit() {
    const slug = this.route.snapshot.paramMap.get('slug') || 'demo-cafe';
    const tableCode = this.route.snapshot.paramMap.get('tableCode');
    this.shell.setMenuContext({
      slug,
      restaurantName: this.shell.restaurantName(),
      tableCode,
      locale: this.shell.locale(),
    });
    this.slug.set(slug);
  }

  heroImage() {
    const url = resolveMediaUrl(this.menu()?.restaurant.imageUrl);
    if (!url) {
      return 'none';
    }
    return `url("${url}")`;
  }

  itemImage(imageUrl: string | null | undefined) {
    return resolveMediaUrl(imageUrl);
  }

  categoryImage(category: CategoryDto) {
    return resolveCategoryImageUrl(category.imageUrl, category.menuGroup);
  }

  itemQty(menuItemId: string) {
    return this.cart.quantityForItem(menuItemId);
  }

  formatPrice(value: number) {
    try {
      return new Intl.NumberFormat(this.shell.locale(), {
        style: 'currency',
        currency: 'IRR',
        maximumFractionDigits: 0,
      }).format(value);
    } catch {
      return `${Math.round(value).toLocaleString('fa-IR')} ریال`;
    }
  }

  isFa() {
    return this.shell.locale() === 'fa-IR';
  }

  restaurantSlogan(restaurant: RestaurantDto) {
    const slogan = restaurant.slogan?.trim();
    return slogan || null;
  }

  restaurantPhones(restaurant: RestaurantDto) {
    return normalizeStringList(restaurant.phoneNumbers);
  }

  restaurantMobiles(restaurant: RestaurantDto) {
    return normalizeStringList(restaurant.mobileNumbers);
  }

  hasRestaurantContacts(restaurant: RestaurantDto) {
    return (
      this.restaurantPhones(restaurant).length > 0 ||
      this.restaurantMobiles(restaurant).length > 0
    );
  }

  selectCategory(categoryId: string) {
    this.activeCategoryId.set(categoryId);
    this.scrollingToCategory = true;
    if (this.scrollUnlockTimer) {
      clearTimeout(this.scrollUnlockTimer);
    }
    this.scrollTimelineTo(categoryId);
    queueMicrotask(() => {
      const el = this.menuMain()?.nativeElement?.querySelector(
        `#cat-${CSS.escape(categoryId)}`,
      );
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      this.scrollUnlockTimer = setTimeout(() => {
        this.scrollingToCategory = false;
      }, 700);
    });
  }

  scrollToMenu() {
    const firstId = this.menu()?.categories[0]?.id;
    if (firstId) {
      this.selectCategory(firstId);
      return;
    }
    const el = this.menuMain()?.nativeElement?.querySelector('#menu-start');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  onMainScroll() {
    if (this.scrollingToCategory) {
      return;
    }
    const root = this.menuMain()?.nativeElement;
    const categories = this.menu()?.categories;
    if (!root || !categories?.length) {
      return;
    }

    const marker = root.scrollTop + 140;
    let current = categories[0].id;
    for (const category of categories) {
      const section = root.querySelector<HTMLElement>(
        `#cat-${CSS.escape(category.id)}`,
      );
      if (!section) {
        continue;
      }
      if (section.offsetTop <= marker) {
        current = category.id;
      }
    }

    if (current !== this.activeCategoryId()) {
      this.activeCategoryId.set(current);
      this.scrollTimelineTo(current);
    }
  }

  addToCart(item: MenuItemDto) {
    if (!item.isAvailable) {
      return;
    }
    this.cart.add(item);
    this.shell.showToast(this.isFa() ? 'به سبد اضافه شد' : 'Added to cart');
  }

  decrementItem(item: MenuItemDto) {
    const line = this.cart.lines().find((l) => l.menuItem.id === item.id);
    if (!line) {
      return;
    }
    this.cart.decrement(line.key);
  }

  callWaiter() {
    const tableCode = this.shell.tableCode();
    if (!tableCode) {
      return;
    }
    this.api
      .createWaiterCall({
        restaurantSlug: this.slug(),
        tableCode,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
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

  submitOrder() {
    const lines = this.cart.lines();
    if (!lines.length || this.submitting()) {
      return;
    }
    this.submitting.set(true);
    this.api
      .createOrder({
        restaurantSlug: this.slug(),
        tableCode: this.shell.tableCode() || undefined,
        items: lines.map((l) => ({
          menuItemId: l.menuItem.id,
          quantity: l.quantity,
          optionIds: l.optionIds,
        })),
      })
      .subscribe({
        next: (order) => {
          this.submitting.set(false);
          this.cart.clear();
          this.shell.closeCart();
          void this.router.navigate(['/order', order.id]);
        },
        error: () => {
          this.submitting.set(false);
          this.shell.showToast(
            this.isFa() ? 'ثبت سفارش ناموفق بود' : 'Order failed',
          );
        },
      });
  }

  reload() {
    this.error.set(null);
    this.load(this.slug(), this.shell.locale());
  }

  private scrollTimelineTo(categoryId: string) {
    const track = this.timelineTrack()?.nativeElement;
    if (!track) {
      return;
    }
    const btn = track.querySelector<HTMLElement>(
      `[data-timeline-id="${CSS.escape(categoryId)}"]`,
    );
    btn?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }

  private load(slug: string, locale: MenuLocale) {
    this.api.getPublicMenu(slug, locale).subscribe({
      next: (menu) => {
        const theme = resolveMenuTheme(menu.restaurant.themeKey);
        const localeDefault = resolveMenuLocale(menu.restaurant.localeDefault);

        this.theme.set(theme);
        this.themeService.loadTheme(theme);
        applyDocumentTheme(theme);
        applyBrandColors(
          (menu.restaurant.brandColors as Record<string, string>) || null,
        );

        const { localeChanged } = this.shell.applyRestaurantDefaults({
          slug,
          localeDefault,
        });
        if (localeChanged) {
          this.shell.restaurantName.set(menu.restaurant.name);
          this.documentBrand.applyFromRestaurant(menu.restaurant);
          applyDocumentLocale(localeDefault);
          this.languageService.switchLang(
            this.languageService.getLangFromLocale(localeDefault),
          );
          // Locale signal change reloads via effect with the restaurant default.
          return;
        }

        this.menu.set(menu);
        this.error.set(null);
        if (!this.activeCategoryId() && menu.categories[0]) {
          this.activeCategoryId.set(menu.categories[0].id);
        }
        applyDocumentLocale(locale);
        this.documentBrand.applyFromRestaurant(menu.restaurant);
        this.shell.setMenuContext({
          slug,
          restaurantName: menu.restaurant.name,
          tableCode: this.shell.tableCode(),
          locale,
        });
        this.languageService.switchLang(
          this.languageService.getLangFromLocale(locale),
        );
      },
      error: () => {
        this.error.set(
          this.isFa()
            ? 'منو پیدا نشد — آیا API روی پورت ۳۰۰۰ اجراست؟'
            : 'Menu not found — is the API running on port 3000?',
        );
      },
    });
  }
}
