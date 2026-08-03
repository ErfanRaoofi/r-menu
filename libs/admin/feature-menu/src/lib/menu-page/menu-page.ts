import { AXBadgeComponent } from '@acorex/components/badge';
import { AXButtonComponent } from '@acorex/components/button';
import { AXDecoratorModule } from '@acorex/components/decorators';
import {
  AXTabStripChangedEvent,
  AXTabsModule,
} from '@acorex/components/tabs';
import { AXPopupService } from '@acorex/components/popup';
import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  MenuItemFormPopupComponent,
  type MenuItemFormPopupResult,
} from '@menu/admin-menu-item-popup';
import { MenuApiClient, RestaurantContextService } from '@menu/shared-api-client';
import type { RestaurantDto } from '@menu/shared-domain';

const ALL_TAB_KEY = 'all';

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
  imports: [
    CurrencyPipe,
    AXTabsModule,
    AXDecoratorModule,
    AXButtonComponent,
    AXBadgeComponent,
  ],
  templateUrl: './menu-page.html',
  styleUrl: './menu-page.css',
})
export class MenuPageComponent implements OnInit {
  private readonly api = inject(MenuApiClient);
  private readonly restaurantCtx = inject(RestaurantContextService);
  private readonly router = inject(Router);
  private readonly popupService = inject(AXPopupService);

  readonly allTabKey = ALL_TAB_KEY;

  readonly restaurant = signal<RestaurantDto | null>(null);
  readonly categories = signal<Array<{ id: string; name: string }>>([]);
  readonly items = signal<MenuItemRow[]>([]);
  readonly selectedTabKey = signal<string>(ALL_TAB_KEY);
  readonly expandedItemId = signal<string | null>(null);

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
    this.api.listRestaurants().subscribe({
      next: (restaurants) => {
        const selected = this.restaurantCtx.pickRestaurant(restaurants);
        if (!selected) {
          return;
        }
        this.restaurant.set(selected);
        this.reloadMenu(selected.id);
      },
      error: () => this.router.navigateByUrl('/login'),
    });
  }

  onTabChanged(event: AXTabStripChangedEvent) {
    const key = event.tab?.key || ALL_TAB_KEY;
    this.selectedTabKey.set(key);
    this.expandedItemId.set(null);
  }

  openAddItemForm() {
    const r = this.restaurant();
    if (!r) {
      return;
    }
    const key = this.selectedTabKey();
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
          this.reloadMenu(r.id);
        }
      });
  }

  openEditItem(item: MenuItemRow) {
    const r = this.restaurant();
    if (!r) {
      return;
    }
    this.popupService
      .open(MenuItemFormPopupComponent, {
        title: 'ویرایش آیتم',
        size: 'md',
        data: {
          restaurantId: r.id,
          categories: this.categories(),
          categoryId: item.categoryId,
          item: {
            id: item.id,
            categoryId: item.categoryId,
            name: item.name,
            nameEn: item.nameEn,
            description: item.description,
            details: item.details,
            price: item.price,
            imageUrl: item.imageUrl,
            rating: item.rating,
            isPopular: item.isPopular,
          },
        },
      })
      .then((result) => {
        const data = result?.data as MenuItemFormPopupResult | undefined;
        if (data?.saved) {
          this.reloadMenu(r.id);
        }
      });
  }

  toggleDetails(id: string) {
    this.expandedItemId.update((current) => (current === id ? null : id));
  }

  itemCountFor(categoryId: string) {
    return this.items().filter((i) => i.categoryId === categoryId).length;
  }

  categoryName(categoryId: string) {
    return this.categories().find((c) => c.id === categoryId)?.name || '';
  }

  toggleAvailability(item: MenuItemRow) {
    const r = this.restaurant();
    if (!r) {
      return;
    }
    this.api.updateItem(item.id, { isAvailable: !item.isAvailable }).subscribe({
      next: () => this.reloadMenu(r.id),
      error: () => alert('تغییر وضعیت ناموفق بود'),
    });
  }

  deleteItem(item: MenuItemRow) {
    const r = this.restaurant();
    if (!r) {
      return;
    }
    if (!confirm(`آیتم «${item.name}» حذف شود؟`)) {
      return;
    }
    this.api.deleteItem(item.id).subscribe({
      next: () => this.reloadMenu(r.id),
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

  private reloadMenu(restaurantId: string) {
    this.api.listCategories(restaurantId).subscribe((cats) => {
      this.categories.set(
        (cats as any[]).map((c) => ({
          id: c.id,
          name:
            c.translations?.find((t: any) => t.locale === 'fa-IR')?.name ||
            c.translations?.[0]?.name ||
            c.id,
        })),
      );
    });

    this.api.listItems(restaurantId).subscribe((items) => {
      this.items.set(
        (items as any[]).map((i) => {
          const fa =
            i.translations?.find((t: any) => t.locale === 'fa-IR') ||
            i.translations?.[0];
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
  }
}
