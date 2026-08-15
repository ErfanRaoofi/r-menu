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
  AuthService,
  MenuApiClient,
  RestaurantContextService,
} from '@menu/shared-api-client';
import { Role, type AdminUserDto, type RestaurantDto } from '@menu/shared-domain';
import { firstValueFrom } from 'rxjs';
import { UserFormPopupComponent } from '../user-form-popup/user-form-popup';
import type { UserFormPopupResult } from '../user-form-popup/user-form-popup.types';

interface UserRow extends AdminUserDto {
  statusLabel: string;
  orgsLabel: string;
  rolesLabel: string;
}

@Component({
  selector: 'menu-users-page',
  standalone: true,
  imports: [AXButtonComponent, AXDataTableModule],
  templateUrl: './users-page.html',
  styleUrl: './users-page.css',
})
export class UsersPageComponent implements OnInit {
  private readonly api = inject(MenuApiClient);
  private readonly auth = inject(AuthService);
  private readonly restaurantCtx = inject(RestaurantContextService);
  private readonly router = inject(Router);
  private readonly popupService = inject(AXPopupService);

  readonly isSuperAdmin = computed(() => this.restaurantCtx.isSuperAdmin());

  private usersCache: UserRow[] = [];
  private restaurantsCache: RestaurantDto[] = [];
  private hasFetched = false;
  private forceReload = false;
  private fetchPromise: Promise<UserRow[]> | null = null;

  protected readonly grid = viewChild<AXDataTableComponent>('usersGrid');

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

  protected readonly inlineRowItems = (): AXRowCommandItem[] => [
    { text: 'ویرایش', icon: 'fa-solid fa-pen', name: 'edit' },
  ];

  protected readonly dataSource = new AXDataSource<UserRow>({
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
      return Promise.resolve(found as UserRow);
    },
  });

  ngOnInit() {
    if (!this.auth.isAuthenticated()) {
      void this.router.navigateByUrl('/login');
      return;
    }
    if (!this.isSuperAdmin() && !this.auth.hasRole(Role.RESTAURANT_ADMIN)) {
      void this.router.navigateByUrl('/menu');
    }
  }

  reloadUsers() {
    this.forceReload = true;
    this.fetchPromise = null;
    this.grid()?.refresh({ reset: true });
  }

  openCreateUser() {
    void this.openUserForm();
  }

  handleCommandItemClick(e: AXRowCommandItemClickEvent) {
    const user = e.data as UserRow | undefined;
    if (!user) {
      e.setLoading?.(false);
      return;
    }
    if (e.name === 'edit') {
      void this.openUserForm(user);
    }
    e.setLoading?.(false);
  }

  private async fetchUsers(force = false): Promise<UserRow[]> {
    if (!force && this.hasFetched) {
      return this.usersCache;
    }
    if (!force && this.fetchPromise) {
      return this.fetchPromise;
    }

    this.fetchPromise = (async () => {
      const restaurants = await firstValueFrom(this.api.listRestaurants());
      this.restaurantsCache = restaurants;

      let users: AdminUserDto[];
      if (this.isSuperAdmin()) {
        users = await firstValueFrom(this.api.listUsers());
      } else {
        const lists = await Promise.all(
          restaurants.map((r) =>
            firstValueFrom(this.api.listUsersByRestaurant(r.id)),
          ),
        );
        const byId = new Map<string, AdminUserDto>();
        for (const list of lists) {
          for (const user of list) {
            byId.set(user.id, user);
          }
        }
        users = [...byId.values()];
      }

      const nameById = new Map(restaurants.map((r) => [r.id, r.name]));
      this.usersCache = users.map((u) => this.toRow(u, nameById));
      this.hasFetched = true;
      return this.usersCache;
    })().catch((err) => {
      this.hasFetched = false;
      this.fetchPromise = null;
      void this.router.navigateByUrl('/login');
      throw err;
    });

    return this.fetchPromise;
  }

  private toRow(
    user: AdminUserDto,
    nameById: Map<string, string>,
  ): UserRow {
    const orgNames = user.roles
      .map((r) =>
        r.role === Role.SUPER_ADMIN
          ? 'سیستم'
          : nameById.get(r.restaurantId || '') || r.restaurantId || '',
      )
      .filter(Boolean);
    const roleNames = user.roles.map((r) => this.roleLabel(r.role));
    return {
      ...user,
      statusLabel: user.isActive ? 'فعال' : 'غیرفعال',
      orgsLabel: orgNames.length ? [...new Set(orgNames)].join('، ') : '—',
      rolesLabel: roleNames.length ? [...new Set(roleNames)].join('، ') : '—',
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

  private async openUserForm(user?: AdminUserDto) {
    const restaurants =
      this.restaurantsCache.length > 0
        ? this.restaurantsCache
        : await firstValueFrom(this.api.listRestaurants());
    this.restaurantsCache = restaurants;

    return this.popupService
      .open(UserFormPopupComponent, {
        title: user ? 'ویرایش کاربر' : 'کاربر جدید',
        size: 'md',
        data: {
          user,
          createMode: !user,
          restaurants: restaurants.map((r) => ({ id: r.id, name: r.name })),
        },
      })
      .then((result) => {
        const data = result?.data as UserFormPopupResult | undefined;
        if (data?.saved) {
          this.reloadUsers();
        }
      });
  }
}
