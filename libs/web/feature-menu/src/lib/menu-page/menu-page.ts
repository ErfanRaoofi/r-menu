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
import { isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AXSkeletonComponent } from '@acorex/components/skeleton';
import { ChefPickCardComponent } from '../chef-pick-card/chef-pick-card';
import { GuestFactCardComponent } from '../guest-fact-card/guest-fact-card';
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
  type TableDto,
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
  guestCopy,
  PublicShellService,
} from '@menu/web-app-layout';
import { catchError, interval, of, startWith, switchMap } from 'rxjs';

interface MenuSectionGroup {
  key: CategoryGroup;
  label: string;
  categories: Array<CategoryDto & { items: MenuItemDto[] }>;
}

@Component({
  selector: 'menu-menu-page',
  standalone: true,
  imports: [FormsModule, AXSkeletonComponent, GuestFactCardComponent, ChefPickCardComponent],
  templateUrl: './menu-page.html',
  host: { class: 'block h-full overflow-hidden' },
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
  readonly callingWaiter = signal(false);

  private readonly menuMain = viewChild<ElementRef<HTMLElement>>('menuMain');
  private readonly timelineTrack =
    viewChild<ElementRef<HTMLElement>>('timelineTrack');

  readonly menu = signal<PublicMenuDto | null>(null);
  readonly theme = signal<MenuThemeKey>('one');
  readonly error = signal<string | null>(null);
  readonly submitting = signal(false);
  readonly activeCategoryId = signal<string>('');
  readonly searchQuery = signal('');
  readonly selectedItem = signal<MenuItemDto | null>(null);
  readonly selectedOptionIds = signal<string[]>([]);
  readonly tables = signal<TableDto[]>([]);
  readonly tablePickerOpen = signal(false);
  readonly loadingTables = signal(false);
  readonly pendingSubmitAfterTable = signal(false);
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

  readonly flatCategories = computed(() =>
    this.sectionGroups().flatMap((group) => group.categories),
  );

  readonly visibleSectionGroups = computed((): MenuSectionGroup[] => {
    const query = this.searchQuery().trim().toLowerCase();
    if (!query) {
      return this.sectionGroups();
    }
    return this.sectionGroups()
      .map((group) => ({
        ...group,
        categories: group.categories
          .map((category) => ({
            ...category,
            items: category.items.filter((item) => {
              const haystack = `${item.name} ${item.description || ''} ${item.details || ''}`.toLowerCase();
              return haystack.includes(query);
            }),
          }))
          .filter((category) => category.items.length > 0),
      }))
      .filter((group) => group.categories.length > 0);
  });

  readonly popularItems = computed(() => {
    const menu = this.menu();
    if (!menu) {
      return [];
    }
    return menu.categories
      .flatMap((category) => category.items)
      .filter((item) => item.isPopular && item.isAvailable)
      .slice(0, 8);
  });

  readonly copy = computed(() => guestCopy(this.shell.locale()));

  readonly totalItemCount = computed(() =>
    this.flatCategories().reduce((sum, category) => sum + category.items.length, 0),
  );

  readonly hasMultipleGroups = computed(() => this.sectionGroups().length > 1);

  readonly sheetPrice = computed(() => {
    const item = this.selectedItem();
    if (!item) {
      return 0;
    }
    const extras = (item.optionGroups || [])
      .flatMap((group) => group.options)
      .filter((option) => this.selectedOptionIds().includes(option.id))
      .reduce((sum, option) => sum + option.priceDelta, 0);
    return item.price + extras;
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
      restaurantLogo: this.shell.restaurantLogo(),
      tableCode,
      locale: this.shell.locale(),
    });
    this.slug.set(slug);
    this.startActiveOrderSync();
  }

  /** Keep header receipt icon on the latest open order for this table. */
  private startActiveOrderSync() {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    interval(5000)
      .pipe(
        startWith(0),
        switchMap(() => {
          const tableCode = this.shell.tableCode();
          if (!tableCode) {
            return of(null);
          }
          return this.api
            .getActivePublicOrder(this.slug(), tableCode)
            .pipe(catchError(() => of(null)));
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((order) => {
        const tableCode = this.shell.tableCode();
        if (!tableCode) {
          return;
        }
        if (order?.id) {
          this.shell.rememberOrder(this.slug(), order.id, tableCode);
          return;
        }
        const storedId = this.shell.activeOrderId();
        if (!storedId) {
          return;
        }
        this.api
          .getOrder(storedId)
          .pipe(catchError(() => of(null)))
          .subscribe((stored) => {
            if (
              !stored ||
              stored.status === 'SERVED' ||
              stored.status === 'CANCELLED'
            ) {
              this.shell.clearActiveOrder(this.slug(), tableCode);
            }
          });
      });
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

  stars(rating: number) {
    return Math.max(0, Math.min(5, Math.round(rating || 0)));
  }

  clearSearch() {
    this.searchQuery.set('');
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

  callPhone(number: string) {
    if (!number || !isPlatformBrowser(this.platformId)) {
      return;
    }
    window.location.href = `tel:${number}`;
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

  addToCart(item: MenuItemDto, optionIds: string[] = []) {
    if (!item.isAvailable) {
      return;
    }
    this.cart.add(item, optionIds);
    this.shell.showToast(this.copy().addedToCart);
  }

  quickAdd(item: MenuItemDto, event?: Event) {
    event?.stopPropagation();
    if (!item.isAvailable) {
      return;
    }
    if (this.hasOptions(item)) {
      this.openItem(item);
      return;
    }
    this.addToCart(item);
  }

  hasOptions(item: MenuItemDto) {
    return (item.optionGroups || []).some((group) => group.options.length > 0);
  }

  openItem(item: MenuItemDto) {
    this.selectedItem.set(item);
    this.selectedOptionIds.set([]);
    this.shell.closeCart();
  }

  closeItem() {
    this.selectedItem.set(null);
    this.selectedOptionIds.set([]);
  }

  isOptionSelected(optionId: string) {
    return this.selectedOptionIds().includes(optionId);
  }

  toggleOption(
    group: MenuItemDto['optionGroups'][number],
    option: MenuItemDto['optionGroups'][number]['options'][number],
  ) {
    const selected = this.selectedOptionIds();
    const groupIds = group.options.map((row) => row.id);
    const isOn = selected.includes(option.id);
    if (isOn) {
      this.selectedOptionIds.set(selected.filter((id) => id !== option.id));
      return;
    }
    if (group.maxSelect <= 1) {
      this.selectedOptionIds.set([
        ...selected.filter((id) => !groupIds.includes(id)),
        option.id,
      ]);
      return;
    }
    const count = selected.filter((id) => groupIds.includes(id)).length;
    if (count >= group.maxSelect) {
      return;
    }
    this.selectedOptionIds.set([...selected, option.id]);
  }

  confirmAddFromSheet() {
    const item = this.selectedItem();
    if (!item || !item.isAvailable) {
      return;
    }
    for (const group of item.optionGroups || []) {
      const count = this.selectedOptionIds().filter((id) =>
        group.options.some((option) => option.id === id),
      ).length;
      if (count < group.minSelect) {
        this.shell.showToast(
          this.copy().pickAtLeast(group.minSelect, group.name),
        );
        return;
      }
    }
    this.addToCart(item, this.selectedOptionIds());
    this.closeItem();
  }

  optionNames(line: { menuItem: MenuItemDto; optionIds: string[] }) {
    if (!line.optionIds.length) {
      return '';
    }
    return (line.menuItem.optionGroups || [])
      .flatMap((group) => group.options)
      .filter((option) => line.optionIds.includes(option.id))
      .map((option) => option.name)
      .join('، ');
  }

  decrementItem(item: MenuItemDto, event?: Event) {
    event?.stopPropagation();
    const line = this.cart.lines().find((l) => l.menuItem.id === item.id);
    if (!line) {
      return;
    }
    this.cart.decrement(line.key);
  }

  callWaiter() {
    const tableCode = this.shell.tableCode();
    if (!tableCode || this.callingWaiter()) {
      return;
    }
    this.callingWaiter.set(true);
    this.api
      .createWaiterCall({
        restaurantSlug: this.slug(),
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

  tableDisplay() {
    const label = this.shell.tableLabel();
    const code = this.shell.tableCode();
    if (!code) {
      return null;
    }
    return label && label !== code ? `${label} (${code})` : code;
  }

  openTablePicker(forSubmit = false) {
    this.pendingSubmitAfterTable.set(forSubmit);
    this.selectedItem.set(null);
    this.tablePickerOpen.set(true);
    this.ensureTablesLoaded();
  }

  closeTablePicker() {
    this.tablePickerOpen.set(false);
    this.pendingSubmitAfterTable.set(false);
  }

  selectTable(table: TableDto) {
    const slug = this.slug();
    this.shell.setTable(table.code, table.label);
    this.tablePickerOpen.set(false);
    const shouldSubmit = this.pendingSubmitAfterTable();
    this.pendingSubmitAfterTable.set(false);
    if (shouldSubmit) {
      this.placeOrder();
      return;
    }
    void this.router.navigate(['/r', slug, 'table', table.code], {
      replaceUrl: true,
    });
  }

  selectTakeaway() {
    this.shell.setTakeaway();
    this.tablePickerOpen.set(false);
    const shouldSubmit = this.pendingSubmitAfterTable();
    this.pendingSubmitAfterTable.set(false);
    if (shouldSubmit) {
      this.placeOrder();
      return;
    }
    void this.router.navigate(['/r', this.slug()], { replaceUrl: true });
  }

  submitOrder() {
    const lines = this.cart.lines();
    if (!lines.length || this.submitting()) {
      return;
    }
    if (!this.shell.tableCode() && !this.shell.takeaway()) {
      this.openTablePicker(true);
      this.shell.showToast(this.copy().tableRequired);
      return;
    }
    this.placeOrder();
  }

  private placeOrder() {
    const lines = this.cart.lines();
    const tableCode = this.shell.tableCode();
    const takeaway = this.shell.takeaway();
    if (!lines.length || (!tableCode && !takeaway) || this.submitting()) {
      return;
    }
    this.submitting.set(true);
    this.api
      .createOrder({
        restaurantSlug: this.slug(),
        ...(tableCode ? { tableCode } : {}),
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
          this.closeTablePicker();
          this.shell.rememberOrder(
            this.slug(),
            order.id,
            order.table?.code || null,
          );
          void this.router.navigate(['/order', order.id]);
        },
        error: () => {
          this.submitting.set(false);
          this.shell.showToast(this.copy().orderFailed);
        },
      });
  }

  private ensureTablesLoaded() {
    if (this.tables().length || this.loadingTables()) {
      return;
    }
    this.loadingTables.set(true);
    this.api.listPublicTables(this.slug()).subscribe({
      next: (tables) => {
        this.tables.set(tables);
        this.loadingTables.set(false);
        this.syncTableLabel(tables);
      },
      error: () => this.loadingTables.set(false),
    });
  }

  private syncTableLabel(tables: TableDto[]) {
    const code = this.shell.tableCode();
    if (!code) {
      return;
    }
    const match = tables.find((table) => table.code === code);
    if (match) {
      this.shell.setTable(match.code, match.label);
    }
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
          restaurantLogo: resolveMediaUrl(menu.restaurant.logoUrl),
          restaurantInfo: {
            name: menu.restaurant.name,
            slogan: menu.restaurant.slogan,
            address: menu.restaurant.address,
            logoUrl: resolveMediaUrl(menu.restaurant.logoUrl),
            imageUrl: resolveMediaUrl(menu.restaurant.imageUrl),
            phoneNumbers: normalizeStringList(menu.restaurant.phoneNumbers),
            mobileNumbers: normalizeStringList(menu.restaurant.mobileNumbers),
            latitude: menu.restaurant.latitude,
            longitude: menu.restaurant.longitude,
          },
          tableCode: this.shell.tableCode(),
          tableLabel: this.shell.tableLabel(),
          locale,
        });
        this.languageService.switchLang(
          this.languageService.getLangFromLocale(locale),
        );
        this.ensureTablesLoaded();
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
