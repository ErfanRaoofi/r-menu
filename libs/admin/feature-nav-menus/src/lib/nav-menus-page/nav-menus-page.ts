import { AXDataSource } from '@acorex/cdk/common';
import { AXButtonComponent } from '@acorex/components/button';
import {
  AXDataTableComponent,
  AXDataTableModule,
  type AXRowCommandItem,
  type AXRowCommandItemClickEvent,
} from '@acorex/components/data-table';
import { AXPopupService } from '@acorex/components/popup';
import { Component, OnInit, inject, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import {
  AdminNavMenuService,
  AuthService,
  MenuApiClient,
} from '@menu/shared-api-client';
import { Role, type AdminNavMenuDto } from '@menu/shared-domain';
import { firstValueFrom } from 'rxjs';
import { NavMenuFormPopupComponent } from '../nav-menu-form-popup/nav-menu-form-popup';
import type { NavMenuFormPopupResult } from '../nav-menu-form-popup/nav-menu-form-popup.types';

interface NavMenuRow extends AdminNavMenuDto {
  rolesLabel: string;
  statusLabel: string;
}

@Component({
  selector: 'menu-nav-menus-page',
  standalone: true,
  imports: [AXButtonComponent, AXDataTableModule],
  templateUrl: './nav-menus-page.html',
  styleUrl: './nav-menus-page.css',
})
export class NavMenusPageComponent implements OnInit {
  private readonly api = inject(MenuApiClient);
  private readonly auth = inject(AuthService);
  private readonly navMenus = inject(AdminNavMenuService);
  private readonly router = inject(Router);
  private readonly popupService = inject(AXPopupService);

  private cache: NavMenuRow[] = [];
  private hasFetched = false;
  private forceReload = false;
  private fetchPromise: Promise<NavMenuRow[]> | null = null;

  protected readonly grid = viewChild<AXDataTableComponent>('navMenusGrid');

  protected readonly tableOptions = {
    look: 'classic' as const,
    itemHeight: 48,
    showHeader: true,
    fixedHeader: true,
    showFooter: false,
    fixedFooter: false,
    alternative: true,
    loading: { enabled: true, animation: true },
  };

  protected readonly inlineRowItems = (): AXRowCommandItem[] => [
    { text: 'ویرایش', icon: 'fa-solid fa-pen', name: 'edit' },
    { text: 'حذف', icon: 'fa-solid fa-trash', name: 'delete', color: 'danger' },
  ];

  protected readonly dataSource = new AXDataSource<NavMenuRow>({
    pageSize: 50,
    key: 'id',
    load: async (e) => {
      const force = this.forceReload;
      this.forceReload = false;
      const all = await this.fetchMenus(force);
      const skip = e.skip ?? 0;
      const take = e.take ?? 50;
      return {
        items: all.slice(skip, skip + take),
        total: all.length,
      };
    },
    byKey: (key) => {
      const found = this.cache.find((u) => u.id === key);
      return Promise.resolve(found as NavMenuRow);
    },
  });

  ngOnInit() {
    if (!this.auth.isAuthenticated()) {
      void this.router.navigateByUrl('/login');
      return;
    }
    if (!this.auth.isSuperAdmin()) {
      void this.router.navigateByUrl('/menu');
    }
  }

  reload() {
    this.forceReload = true;
    this.fetchPromise = null;
    this.grid()?.refresh({ reset: true });
  }

  openCreate() {
    void this.openForm();
  }

  handleCommandItemClick(e: AXRowCommandItemClickEvent) {
    const row = e.data as NavMenuRow | undefined;
    if (!row) {
      e.setLoading?.(false);
      return;
    }
    if (e.name === 'edit') {
      void this.openForm(row);
    } else if (e.name === 'delete') {
      if (confirm(`منوی «${row.title}» حذف شود؟`)) {
        this.api.deleteNavMenu(row.id).subscribe({
          next: () => {
            this.reload();
            this.navMenus.load().subscribe();
          },
        });
      }
    }
    e.setLoading?.(false);
  }

  private async fetchMenus(force = false): Promise<NavMenuRow[]> {
    if (!force && this.hasFetched) {
      return this.cache;
    }
    if (!force && this.fetchPromise) {
      return this.fetchPromise;
    }

    this.fetchPromise = firstValueFrom(this.api.listNavMenus())
      .then((list) => {
        this.cache = list.map((m) => this.toRow(m));
        this.hasFetched = true;
        return this.cache;
      })
      .catch((err) => {
        this.hasFetched = false;
        this.fetchPromise = null;
        throw err;
      });

    return this.fetchPromise;
  }

  private toRow(menu: AdminNavMenuDto): NavMenuRow {
    return {
      ...menu,
      statusLabel: menu.isActive ? 'فعال' : 'غیرفعال',
      rolesLabel: menu.roles.map((r) => this.roleLabel(r)).join('، ') || '—',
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

  private async openForm(menu?: AdminNavMenuDto) {
    return this.popupService
      .open(NavMenuFormPopupComponent, {
        title: menu ? 'ویرایش منو' : 'منوی جدید',
        size: 'md',
        data: {
          menu,
          createMode: !menu,
        },
      })
      .then((result) => {
        const data = result?.data as NavMenuFormPopupResult | undefined;
        if (data?.saved) {
          this.reload();
          this.navMenus.load().subscribe();
        }
      });
  }
}
