import { AXDataSource } from '@acorex/cdk/common';
import { AXButtonComponent } from '@acorex/components/button';
import {
  AXDataTableComponent,
  AXDataTableModule,
  type AXRowCommandItem,
  type AXRowCommandItemClickEvent,
} from '@acorex/components/data-table';
import { AXPopupService } from '@acorex/components/popup';
import { Component, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import {
  RestaurantFormPopupComponent,
  type RestaurantFormPopupResult,
} from '@menu/admin-restaurant-form-popup';
import {
  RestaurantUsersPopupComponent,
  type RestaurantUsersPopupResult,
} from '@menu/admin-restaurant-users-popup';
import {
  AuthService,
  MenuApiClient,
  RestaurantContextService,
} from '@menu/shared-api-client';
import { type RestaurantDto } from '@menu/shared-domain';
import { firstValueFrom } from 'rxjs';

interface RestaurantRow extends RestaurantDto {
  statusLabel: string;
}

@Component({
  selector: 'menu-restaurants-page',
  standalone: true,
  imports: [AXButtonComponent, AXDataTableModule],
  templateUrl: './restaurants-page.html',
  styleUrl: './restaurants-page.css',
})
export class RestaurantsPageComponent implements OnInit {
  private readonly api = inject(MenuApiClient);
  private readonly auth = inject(AuthService);
  private readonly restaurantCtx = inject(RestaurantContextService);
  private readonly router = inject(Router);
  private readonly popupService = inject(AXPopupService);

  readonly isSuperAdmin = computed(() => this.restaurantCtx.isSuperAdmin());
  readonly selectedRestaurant = signal<RestaurantDto | null>(null);

  private restaurantsCache: RestaurantRow[] = [];
  private hasFetched = false;
  private forceReload = false;
  private pendingSelectId?: string;
  private fetchPromise: Promise<RestaurantRow[]> | null = null;

  protected readonly grid = viewChild<AXDataTableComponent>('restaurantsGrid');

  protected readonly tableOptions = signal({
    look: 'classic' as const,
    itemHeight: 48,
    showHeader: true,
    fixedHeader: true,
    showFooter: false,
    fixedFooter: false,
    alternative: true,
    loading: { enabled: true, animation: true },
  });

  protected readonly inlineRowItems = (rowData: unknown): AXRowCommandItem[] => {
    const restaurant = rowData as RestaurantRow;
    const isSelected = this.selectedRestaurant()?.id === restaurant.id;

    return [
      {
        text: isSelected ? 'فعال' : 'انتخاب',
        icon: isSelected ? 'fa-solid fa-circle-check' : 'fa-solid fa-check',
        name: 'select',
        color: isSelected ? 'success' : 'primary',
        disabled: isSelected,
      },
      { text: 'کاربران', icon: 'fa-solid fa-users', name: 'users' },
      { text: 'ویرایش', icon: 'fa-solid fa-pen', name: 'edit' },
    ];
  };

  protected readonly dropdownRowItems = (rowData: unknown): AXRowCommandItem[] => {
    const restaurant = rowData as RestaurantRow;
    const items: AXRowCommandItem[] = [];

    if (restaurant.latitude != null && restaurant.longitude != null) {
      items.push({
        text: 'لوکیشن',
        icon: 'fa-solid fa-location-dot',
        name: 'maps',
      });
    }

    if (this.isSuperAdmin()) {
      items.push({
        text: restaurant.isActive ? 'غیرفعال کردن' : 'فعال کردن',
        icon: 'fa-solid fa-power-off',
        name: 'toggleActive',
        color: 'danger',
        divided: items.length > 0,
      });
    }

    return items;
  };

  protected readonly dataSource = new AXDataSource<RestaurantRow>({
    pageSize: 20,
    key: 'id',
    load: async (e) => {
      const force = this.forceReload;
      this.forceReload = false;
      const all = await this.fetchRestaurants(force);
      const skip = e.skip ?? 0;
      const take = e.take ?? 20;
      return {
        items: all.slice(skip, skip + take),
        total: all.length,
      };
    },
    byKey: (key) => {
      const found = this.restaurantsCache.find((r) => r.id === key);
      return Promise.resolve(found as RestaurantRow);
    },
  });

  ngOnInit() {
    if (!this.auth.isAuthenticated()) {
      this.router.navigateByUrl('/login');
      return;
    }
    // Initial fetch is triggered by data-table via dataSource.load (shows loading).
  }

  reloadRestaurants(selectId?: string) {
    this.pendingSelectId = selectId;
    this.forceReload = true;
    this.fetchPromise = null;
    this.grid()?.refresh({ reset: true });
  }

  openCreateRestaurant() {
    void this.openRestaurantFormPopup();
  }

  handleCommandItemClick(e: AXRowCommandItemClickEvent) {
    const restaurant = e.data as RestaurantRow | undefined;
    if (!restaurant) {
      e.setLoading?.(false);
      return;
    }

    switch (e.name) {
      case 'users':
        this.selectRestaurant(restaurant);
        void this.openUsersPopup(restaurant);
        e.setLoading?.(false);
        break;
      case 'edit':
        void this.openRestaurantFormPopup(restaurant);
        e.setLoading?.(false);
        break;
      case 'select':
        this.selectRestaurant(restaurant);
        this.grid()?.refresh({ reset: false });
        e.setLoading?.(false);
        break;
      case 'maps': {
        const url = this.mapsLink(restaurant);
        if (url) {
          window.open(url, '_blank', 'noopener,noreferrer');
        }
        e.setLoading?.(false);
        break;
      }
      case 'toggleActive':
        this.toggleRestaurantActive(restaurant, () => e.setLoading?.(false));
        break;
      default:
        e.setLoading?.(false);
        break;
    }
  }

  private async fetchRestaurants(force = false): Promise<RestaurantRow[]> {
    if (!force && this.hasFetched) {
      return this.restaurantsCache;
    }

    if (!force && this.fetchPromise) {
      return this.fetchPromise;
    }

    this.fetchPromise = firstValueFrom(this.api.listRestaurants())
      .then((list) => {
        this.restaurantsCache = list.map((r) => ({
          ...r,
          statusLabel: r.isActive ? 'فعال' : 'غیرفعال',
        }));
        this.hasFetched = true;

        const selectId = this.pendingSelectId;
        this.pendingSelectId = undefined;
        const selected = selectId
          ? this.restaurantsCache.find((r) => r.id === selectId) ||
            this.restaurantCtx.pickRestaurant(this.restaurantsCache)
          : this.restaurantCtx.pickRestaurant(this.restaurantsCache);

        if (selected) {
          this.restaurantCtx.setRestaurant(selected);
        }
        this.selectedRestaurant.set(selected);
        return this.restaurantsCache;
      })
      .catch((err) => {
        this.hasFetched = false;
        this.fetchPromise = null;
        this.router.navigateByUrl('/login');
        throw err;
      });

    return this.fetchPromise;
  }

  private openRestaurantFormPopup(restaurant?: RestaurantDto) {
    return this.popupService
      .open(RestaurantFormPopupComponent, {
        title: restaurant ? 'ویرایش رستوران' : 'رستوران جدید',
        size: 'lg',
        data: restaurant
          ? {
              restaurant: {
                id: restaurant.id,
                name: restaurant.name,
                slug: restaurant.slug,
                address: restaurant.address,
                latitude: restaurant.latitude,
                longitude: restaurant.longitude,
                imageUrl: restaurant.imageUrl,
                logoUrl: restaurant.logoUrl,
                localeDefault: restaurant.localeDefault,
                themeKey: restaurant.themeKey,
                slogan: restaurant.slogan,
                phoneNumbers: restaurant.phoneNumbers || [],
                mobileNumbers: restaurant.mobileNumbers || [],
                isActive: restaurant.isActive,
              },
            }
          : {},
      })
      .then((result) => {
        const data = result?.data as RestaurantFormPopupResult | undefined;
        if (!data?.saved) {
          return;
        }
        this.reloadRestaurants(data.restaurantId);
      });
  }

  private selectRestaurant(restaurant: RestaurantDto) {
    this.restaurantCtx.setRestaurant(restaurant);
    this.selectedRestaurant.set(restaurant);
  }

  private openUsersPopup(restaurant: RestaurantDto) {
    return this.popupService
      .open(RestaurantUsersPopupComponent, {
        title: `کاربران — ${restaurant.name}`,
        size: 'lg',
        data: {
          restaurantId: restaurant.id,
          restaurantName: restaurant.name,
        },
      })
      .then((result) => {
        const data = result?.data as RestaurantUsersPopupResult | undefined;
        if (data?.changed) {
          // Users changed only; restaurants list stays the same.
        }
      });
  }

  private toggleRestaurantActive(
    restaurant: RestaurantDto,
    done?: () => void,
  ) {
    if (!this.isSuperAdmin()) {
      done?.();
      return;
    }
    this.api
      .updateRestaurant(restaurant.id, { isActive: !restaurant.isActive })
      .subscribe({
        next: () => {
          this.reloadRestaurants();
          done?.();
        },
        error: () => {
          alert('تغییر وضعیت ناموفق بود');
          done?.();
        },
      });
  }

  private mapsLink(restaurant: RestaurantDto) {
    if (restaurant.latitude == null || restaurant.longitude == null) {
      return null;
    }
    return `https://www.google.com/maps?q=${restaurant.latitude},${restaurant.longitude}`;
  }
}
