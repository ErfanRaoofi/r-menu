import { AXBadgeComponent } from '@acorex/components/badge';
import { AXButtonComponent } from '@acorex/components/button';
import { AXDecoratorModule } from '@acorex/components/decorators';
import { AXPopupService } from '@acorex/components/popup';
import { AXTabStripChangedEvent, AXTabsModule } from '@acorex/components/tabs';
import { CurrencyPipe, NgClass } from '@angular/common';
import { Component, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { MenuItemFormPopupComponent, type MenuItemFormPopupResult } from '@menu/admin-menu-item-popup';
import { MenuApiClient, RestaurantContextService } from '@menu/shared-api-client';
import {
  CATEGORY_GROUP_LABELS,
  CATEGORY_GROUP_ORDER,
  CategoryGroup,
  compareCategoryGroups,
} from '@menu/shared-domain';

import { AXAccordionCdkModule } from '@acorex/cdk/accordion';
import { AXAccordionLook, AXAccordionModule } from '@acorex/components/accordion';
import { AXSkeletonComponent } from '@acorex/components/skeleton';

import { MenuItemsSwiperComponent, type MenuItemSlide } from '../menu-items-swiper/menu-items-swiper';
import { AXRippleDirective } from "@acorex/cdk/common";

const ALL_TAB_KEY = 'all';

interface MenuCategoryRow {
  id: string;
  name: string;
  menuGroup: CategoryGroup;
}

interface MenuSectionGroup {
  key: CategoryGroup;
  label: string;
  categories: MenuCategoryRow[];
}

interface MenuItemRow {
  id: string;
  categoryId: string;
  name: string;
  nameEn: string;
  description: string | null;
  details: string | null;
  price: number;
  imageUrl: string | null;
  rating: number;
  isPopular: boolean;
  isAvailable: boolean;
}

@Component({
  selector: 'menu-menu-page',
  standalone: true,
  imports: [CurrencyPipe, AXTabsModule, AXDecoratorModule, AXButtonComponent, AXBadgeComponent, AXAccordionModule, AXSkeletonComponent, AXAccordionCdkModule, MenuItemsSwiperComponent, AXRippleDirective, NgClass],
  templateUrl: './menu-page.html',
  styleUrl: './menu-page.css',
})
export class MenuPageComponent implements OnInit {
  private readonly api = inject(MenuApiClient);
  private readonly restaurantCtx = inject(RestaurantContextService);
  private readonly router = inject(Router);
  private readonly popupService = inject(AXPopupService);

  listCategoriesLoading = signal(true);
  listItemsLoading = signal(true);
  /** Id of the item whose availability is being toggled; null when idle. */
  updatingItemId = signal<string | null>(null);

  readonly allTabKey = ALL_TAB_KEY;

  readonly restaurant = this.restaurantCtx.restaurant;
  readonly categories = signal<MenuCategoryRow[]>([]);
  readonly items = signal<MenuItemRow[]>([]);
  readonly selectedTabKey = signal<string>(ALL_TAB_KEY);
  readonly expandedItemId = signal<string | null>(null);

  protected options = signal<{
    isAccordion: boolean;
    textdecoration: boolean;
    look: AXAccordionLook;
  }>({
    isAccordion: false,
    textdecoration: false,
    look: 'solid',
  });

  readonly sectionGroups = computed((): MenuSectionGroup[] => {
    const byGroup = new Map<CategoryGroup, MenuSectionGroup>();
    for (const key of CATEGORY_GROUP_ORDER) {
      byGroup.set(key, {
        key,
        label: CATEGORY_GROUP_LABELS[key].fa,
        categories: [],
      });
    }

    const sorted = [...this.categories()].sort((a, b) =>
      compareCategoryGroups(a.menuGroup, b.menuGroup),
    );

    for (const category of sorted) {
      const key = category.menuGroup || CategoryGroup.RESTAURANT;
      const bucket = byGroup.get(key);
      if (bucket) {
        bucket.categories.push(category);
      }
    }

    return [...byGroup.values()].filter((g) => g.categories.length > 0);
  });

  readonly visibleItems = computed(() => {
    const key = this.selectedTabKey();
    if (key === ALL_TAB_KEY) {
      return this.items();
    }
    return this.items().filter((i) => i.categoryId === key);
  });

  readonly selectedCategoryName = computed(() => {
    const key = this.selectedTabKey();
    if (key === ALL_TAB_KEY) {
      return 'همه';
    }
    return this.categories().find((c) => c.id === key)?.name || '';
  });

  ngOnInit() {
    const selected = this.restaurantCtx.restaurant();
    if (!selected) {
      this.router.navigateByUrl('/select-restaurant');
      return;
    }
    this.handleCategories(selected.id);
    this.handleItems(selected.id);
  }

  handleIsCollapsedChange(isCollapsed: boolean) {

  }

  onTabChanged(event: AXTabStripChangedEvent) {
    const key = event.tab?.key || ALL_TAB_KEY;
    this.selectedTabKey.set(key);
    this.expandedItemId.set(null);
  }

  openAddItemForm(categoryId?: string) {
    const r = this.restaurant();
    if (!r) {
      return;
    }
    const key = categoryId ?? this.selectedTabKey();
    this.popupService
      .open(MenuItemFormPopupComponent, {
        title: 'افزودن آیتم',
        size: 'md',
        data: {
          restaurantId: r.id,
          categories: this.categories(),
          categoryId: key === ALL_TAB_KEY ? undefined : key,
        },
      })
      .then((result) => {
        const data = result?.data as MenuItemFormPopupResult | undefined;
        if (data?.saved) {
          this.handleCategories(r.id);
          this.handleItems(r.id);
        }
      });
  }

  openEditItem(item: MenuItemSlide) {
    const r = this.restaurant();
    if (!r) {
      return;
    }
    const full = this.items().find((i) => i.id === item.id);
    if (!full) {
      return;
    }
    this.popupService
      .open(MenuItemFormPopupComponent, {
        title: 'ویرایش آیتم',
        size: 'md',
        data: {
          restaurantId: r.id,
          categories: this.categories(),
          categoryId: full.categoryId,
          item: {
            id: full.id,
            categoryId: full.categoryId,
            name: full.name,
            nameEn: full.nameEn,
            description: full.description,
            details: full.details,
            price: full.price,
            imageUrl: full.imageUrl,
            rating: full.rating,
            isPopular: full.isPopular,
          },
        },
      })
      .then((result) => {
        const data = result?.data as MenuItemFormPopupResult | undefined;
        if (data?.saved) {
          this.handleCategories(r.id);
          this.handleItems(r.id);
        }
      });
  }

  toggleDetails(id: string) {
    this.expandedItemId.update((current) => (current === id ? null : id));
  }

  itemCountFor(categoryId: string) {
    return this.items().filter((i) => i.categoryId === categoryId).length;
  }

  itemsForCategory(categoryId: string) {
    return this.items().filter((i) => i.categoryId === categoryId);
  }

  categoryName(categoryId: string) {
    return this.categories().find((c) => c.id === categoryId)?.name || '';
  }

  toggleAvailability(item: MenuItemSlide) {
    if (this.updatingItemId()) {
      return;
    }

    const restaurantId = this.restaurant()?.id;
    if (!restaurantId) {
      return;
    }

    this.updatingItemId.set(item.id);

    this.api.updateItem(item.id, { isAvailable: !item.isAvailable }).subscribe({
      next: () => {
        // Update local state so the swiper is not replaced by a full-list skeleton.
        this.items.update((list) =>
          list.map((i) => (i.id === item.id ? { ...i, isAvailable: !i.isAvailable } : i)),
        );
        this.updatingItemId.set(null);
      },
      error: () => {
        this.updatingItemId.set(null);
        alert('تغییر وضعیت ناموفق بود');
      },
    });
  }

  deleteItem(item: MenuItemSlide) {
    const r = this.restaurant();
    if (!r) {
      return;
    }
    if (!confirm(`آیتم «${item.name}» حذف شود؟`)) {
      return;
    }
    this.api.deleteItem(item.id).subscribe({
      next: () => this.handleItems(r.id),
      error: () => alert('حذف آیتم ناموفق بود'),
    });
  }

  /** Normalize legacy `/uploads/...` paths to the API-proxied URL. */
  private resolveImageUrl(url: string | null | undefined): string | null {
    if (!url) {
      return null;
    }
    if (url.startsWith('/uploads/')) {
      return `/api/v1/uploads/file/${url.slice('/uploads/'.length)}`;
    }
    return url;
  }

  handleCategories(restaurantId: string) {
    if (!this.listCategoriesLoading()) {
      this.listCategoriesLoading.set(true);
    }

    const listCategoriesService = this.api.listCategories(restaurantId).subscribe((cats) => {
      this.categories.set(
        (cats as any[]).map((c) => ({
          id: c.id,
          name:
            c.translations?.find((t: any) => t.locale === 'fa-IR')?.name ||
            c.translations?.[0]?.name ||
            c.id,
          menuGroup: (c.menuGroup as CategoryGroup) || CategoryGroup.RESTAURANT,
        })),
      );
    });

    listCategoriesService.add(() => this.listCategoriesLoading.set(false));
  }

  handleItems(restaurantId: string) {
    if (!this.listItemsLoading()) {
      this.listItemsLoading.set(true);
    }

    const listItemsService = this.api.listItems(restaurantId).subscribe((items) => {
      this.items.set(
        (items as any[]).map((i) => {
          const fa = i.translations?.find((t: any) => t.locale === 'fa-IR') || i.translations?.[0];
          const en = i.translations?.find((t: any) => t.locale === 'en-US');
          return {
            id: i.id,
            categoryId: i.categoryId,
            name: fa?.name || i.id,
            nameEn: en?.name || '',
            description: fa?.description || null,
            details: fa?.details || null,
            price: Number(i.price),
            imageUrl: this.resolveImageUrl(i.imageUrl),
            rating: Number(i.rating ?? 0),
            isPopular: !!i.isPopular,
            isAvailable: i.isAvailable !== false,
          };
        }),
      );
    });

    listItemsService.add(() => this.listItemsLoading.set(false));
  }

  test = viewChild('test')
  axAccordionCloseButton = viewChild('axAccordionCloseButton')

  handleTest(a: any){
    console.log(this.test());
    console.log(this.axAccordionCloseButton());
    console.log(a);
    
  }
}
