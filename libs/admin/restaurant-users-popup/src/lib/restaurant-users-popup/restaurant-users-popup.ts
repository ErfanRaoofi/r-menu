import { AXDataSource } from '@acorex/cdk/common';
import { AXButtonComponent } from '@acorex/components/button';
import {
  AXDataTableComponent,
  AXDataTableModule,
  type AXRowCommandItem,
  type AXRowCommandItemClickEvent,
} from '@acorex/components/data-table';
import { AXBasePageComponent } from '@acorex/components/page';
import { AXPopupService } from '@acorex/components/popup';
import {
  afterNextRender,
  Component,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { MenuApiClient } from '@menu/shared-api-client';
import {
  Role,
  type AdminUserDto,
  type RestaurantDto,
} from '@menu/shared-domain';
import { firstValueFrom } from 'rxjs';
import { RestaurantUserFormPopupComponent } from '../restaurant-user-form-popup/restaurant-user-form-popup';
import type { RestaurantUserFormPopupResult } from '../restaurant-user-form-popup/restaurant-user-form-popup.types';
import type {
  RestaurantUserRow,
  RestaurantUsersPopupData,
  RestaurantUsersPopupResult,
} from './restaurant-users-popup.types';

@Component({
  selector: 'menu-restaurant-users-popup',
  standalone: true,
  imports: [AXButtonComponent, AXDataTableModule],
  templateUrl: './restaurant-users-popup.html',
  styleUrl: './restaurant-users-popup.css',
})
export class RestaurantUsersPopupComponent
  extends AXBasePageComponent
  implements RestaurantUsersPopupData
{
  private readonly api = inject(MenuApiClient);
  private readonly popupService = inject(AXPopupService);

  /** Populated by AXPopupService from `config.data`. */
  restaurantId = '';
  restaurantName = '';

  readonly ready = signal(false);

  private usersCache: RestaurantUserRow[] = [];
  private restaurantsCache: Array<{ id: string; name: string }> = [];
  private hasFetched = false;
  private forceReload = false;
  private fetchPromise: Promise<RestaurantUserRow[]> | null = null;
  private changed = false;

  protected readonly grid = viewChild<AXDataTableComponent>('usersGrid');

  protected readonly tableOptions = signal({
    look: 'classic' as const,
    itemHeight: 44,
    showHeader: true,
    fixedHeader: true,
    showFooter: false,
    fixedFooter: false,
    alternative: true,
    loading: { enabled: true, animation: true },
  });

  protected readonly inlineRowItems: AXRowCommandItem[] = [
    {
      name: 'edit',
      text: 'ویرایش',
      icon: 'fa-solid fa-pen',
      color: 'primary',
      divided: false,
    },
  ];

  protected readonly dataSource = new AXDataSource<RestaurantUserRow>({
    pageSize: 20,
    key: 'id',
    load: async (e) => {
      const force = this.forceReload;
      this.forceReload = false;
      const all = await this.fetchUsers(force);
      const skip = e.skip ?? 0;
      const take = e.take ?? 20;
      return {
        items: all.slice(skip, skip + take),
        total: all.length,
      };
    },
    byKey: (key) => {
      const found = this.usersCache.find((u) => u.id === key);
      return Promise.resolve(found as RestaurantUserRow);
    },
  });

  constructor() {
    super();
    afterNextRender(() => {
      this.ready.set(true);
      void this.ensureRestaurants();
    });
  }

  openCreateUser() {
    void this.openUserForm();
  }

  openAssignExisting() {
    void this.openUserForm({ assignExisting: true });
  }

  handleCommandItemClick(e: AXRowCommandItemClickEvent) {
    const user = e.data as RestaurantUserRow | undefined;
    if (!user) {
      e.setLoading?.(false);
      return;
    }

    if (e.name === 'edit') {
      void this.openUserForm({ userId: user.id }).finally(() => {
        e.setLoading?.(false);
      });
      return;
    }

    e.setLoading?.(false);
  }

  done() {
    this.close({ changed: this.changed } satisfies RestaurantUsersPopupResult);
  }

  private async openUserForm(options?: {
    userId?: string;
    assignExisting?: boolean;
  }) {
    await this.ensureRestaurants();

    let user: AdminUserDto | undefined;
    if (options?.userId) {
      try {
        user = await firstValueFrom(this.api.getUser(options.userId));
      } catch {
        alert('بارگذاری کاربر ناموفق بود.');
        return;
      }
    }

    return this.popupService
      .open(RestaurantUserFormPopupComponent, {
        title: user
          ? 'ویرایش کاربر'
          : options?.assignExisting
            ? 'افزودن کاربر موجود'
            : 'کاربر جدید',
        size: 'md',
        data: {
          restaurantId: this.restaurantId,
          restaurantName: this.restaurantName,
          restaurants: this.restaurantsCache,
          user,
          assignExisting: !!options?.assignExisting,
        },
      })
      .then((result) => {
        const data = result?.data as RestaurantUserFormPopupResult | undefined;
        if (!data?.saved) {
          return;
        }
        this.changed = true;
        this.reloadUsers();
      });
  }

  private async ensureRestaurants() {
    if (this.restaurantsCache.length) {
      return;
    }
    try {
      const rows = await firstValueFrom(this.api.listRestaurants());
      this.restaurantsCache = (rows as RestaurantDto[]).map((r) => ({
        id: r.id,
        name: r.name,
      }));
    } catch {
      this.restaurantsCache = this.restaurantId
        ? [{ id: this.restaurantId, name: this.restaurantName }]
        : [];
    }
  }

  private reloadUsers() {
    this.forceReload = true;
    this.fetchPromise = null;
    this.grid()?.refresh({ reset: true });
  }

  private async fetchUsers(force = false): Promise<RestaurantUserRow[]> {
    if (!this.restaurantId) {
      this.usersCache = [];
      this.hasFetched = true;
      return this.usersCache;
    }

    if (!force && this.hasFetched) {
      return this.usersCache;
    }

    if (!force && this.fetchPromise) {
      return this.fetchPromise;
    }

    this.fetchPromise = firstValueFrom(
      this.api.listUsersByRestaurant(this.restaurantId),
    )
      .then((rows) => {
        this.usersCache = rows.map((u) => this.toRow(u));
        this.hasFetched = true;
        return this.usersCache;
      })
      .catch(() => {
        this.usersCache = [];
        this.hasFetched = true;
        this.fetchPromise = null;
        return this.usersCache;
      });

    return this.fetchPromise;
  }

  private toRow(u: AdminUserDto): RestaurantUserRow {
    const rolesForRestaurant = (u.roles || []).filter(
      (role) =>
        role.restaurantId === this.restaurantId ||
        role.role === Role.SUPER_ADMIN,
    );
    const displayRoles = rolesForRestaurant.length
      ? rolesForRestaurant
      : u.roles || [];

    return {
      id: u.id,
      email: u.email,
      fullName: u.fullName,
      isActive: u.isActive,
      statusLabel: u.isActive ? 'فعال' : 'غیرفعال',
      roles: u.roles || [],
      rolesLabel: displayRoles.map((role) => this.roleLabel(role.role)).join('، '),
    };
  }

  private roleLabel(role: string) {
    switch (role) {
      case Role.SUPER_ADMIN:
        return 'سوپرادمین';
      case Role.RESTAURANT_ADMIN:
        return 'مدیر رستوران';
      case Role.STAFF:
        return 'کارمند';
      default:
        return role;
    }
  }
}
