import { AXDataSource } from '@acorex/cdk/common';
import { AXButtonComponent } from '@acorex/components/button';
import {
  AXDataTableComponent,
  AXDataTableModule,
  type AXRowCommandItem,
  type AXRowCommandItemClickEvent,
} from '@acorex/components/data-table';
import { AXPopupService } from '@acorex/components/popup';
import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import {
  CategoryFormPopupComponent,
  type CategoryFormPopupResult,
} from '@menu/admin-category-popup';
import {
  AuthService,
  MenuApiClient,
  RestaurantContextService,
} from '@menu/shared-api-client';
import {
  CategoryGroup,
  categoryGroupLabel,
  resolveCategoryImageUrl,
} from '@menu/shared-domain';
import { firstValueFrom } from 'rxjs';

interface CategoryRow {
  id: string;
  nameFa: string;
  nameEn: string;
  menuGroup: CategoryGroup;
  groupLabel: string;
  imageUrl: string | null;
  displayImageUrl: string;
  sortOrder: number;
  isActive: boolean;
  statusLabel: string;
}

@Component({
  selector: 'menu-categories-page',
  standalone: true,
  imports: [AXButtonComponent, AXDataTableModule],
  templateUrl: './categories-page.html',
  styleUrl: './categories-page.css',
})
export class CategoriesPageComponent implements OnInit {
  private readonly api = inject(MenuApiClient);
  private readonly auth = inject(AuthService);
  private readonly restaurantCtx = inject(RestaurantContextService);
  private readonly router = inject(Router);
  private readonly popupService = inject(AXPopupService);

  readonly restaurant = this.restaurantCtx.restaurant;

  private categoriesCache: CategoryRow[] = [];
  private hasFetched = false;
  private forceReload = false;
  private fetchPromise: Promise<CategoryRow[]> | null = null;

  protected readonly grid = viewChild<AXDataTableComponent>('categoriesGrid');

  protected readonly tableOptions = signal({
    look: 'classic' as const,
    itemHeight: 56,
    showHeader: true,
    fixedHeader: true,
    showFooter: false,
    fixedFooter: false,
    alternative: true,
    loading: { enabled: true, animation: true },
  });

  protected readonly inlineRowItems = (_rowData: unknown): AXRowCommandItem[] => [
    { text: 'ویرایش', icon: 'fa-solid fa-pen', name: 'edit', color: 'primary' },
  ];

  protected readonly dropdownRowItems = (
    rowData: unknown,
  ): AXRowCommandItem[] => {
    const category = rowData as CategoryRow;
    return [
      {
        text: category.isActive ? 'غیرفعال کردن' : 'فعال کردن',
        icon: 'fa-solid fa-power-off',
        name: 'toggleActive',
      },
      {
        text: 'حذف',
        icon: 'fa-solid fa-trash',
        name: 'delete',
        color: 'danger',
        divided: true,
      },
    ];
  };

  protected readonly dataSource = new AXDataSource<CategoryRow>({
    pageSize: 20,
    key: 'id',
    load: async (e) => {
      const force = this.forceReload;
      this.forceReload = false;
      const all = await this.fetchCategories(force);
      const skip = e.skip ?? 0;
      const take = e.take ?? 20;
      return {
        items: all.slice(skip, skip + take),
        total: all.length,
      };
    },
    byKey: (key) => {
      const found = this.categoriesCache.find((c) => c.id === key);
      return Promise.resolve(found as CategoryRow);
    },
  });

  ngOnInit() {
    if (!this.auth.isAuthenticated()) {
      this.router.navigateByUrl('/login');
      return;
    }

    if (!this.restaurantCtx.restaurant()) {
      this.router.navigateByUrl('/select-restaurant');
    }
  }

  openAddForm() {
    const r = this.restaurant();
    if (!r) {
      return;
    }
    void this.popupService
      .open(CategoryFormPopupComponent, {
        title: 'افزودن دسته‌بندی',
        size: 'md',
        data: { restaurantId: r.id },
      })
      .then((result) => {
        const data = result?.data as CategoryFormPopupResult | undefined;
        if (data?.saved) {
          this.reloadCategories();
        }
      });
  }

  handleCommandItemClick(e: AXRowCommandItemClickEvent) {
    const category = e.data as CategoryRow | undefined;
    if (!category) {
      e.setLoading?.(false);
      return;
    }

    switch (e.name) {
      case 'edit':
        void this.openEditForm(category);
        e.setLoading?.(false);
        break;
      case 'toggleActive':
        this.toggleCategoryActive(category, () => e.setLoading?.(false));
        break;
      case 'delete':
        this.deleteCategory(category, () => e.setLoading?.(false));
        break;
      default:
        e.setLoading?.(false);
        break;
    }
  }

  private openEditForm(category: CategoryRow) {
    const r = this.restaurant();
    if (!r) {
      return;
    }
    return this.popupService
      .open(CategoryFormPopupComponent, {
        title: 'ویرایش دسته‌بندی',
        size: 'md',
        data: {
          restaurantId: r.id,
          category: {
            id: category.id,
            nameFa: category.nameFa,
            nameEn: category.nameEn,
            menuGroup: category.menuGroup,
            imageUrl: category.imageUrl,
            sortOrder: category.sortOrder,
            isActive: category.isActive,
          },
        },
      })
      .then((result) => {
        const data = result?.data as CategoryFormPopupResult | undefined;
        if (data?.saved) {
          this.reloadCategories();
        }
      });
  }

  private toggleCategoryActive(category: CategoryRow, done?: () => void) {
    this.api
      .updateCategory(category.id, { isActive: !category.isActive })
      .subscribe({
        next: () => {
          this.reloadCategories();
          done?.();
        },
        error: () => {
          alert('تغییر وضعیت ناموفق بود');
          done?.();
        },
      });
  }

  private deleteCategory(category: CategoryRow, done?: () => void) {
    if (!confirm(`دسته‌بندی «${category.nameFa}» حذف شود؟`)) {
      done?.();
      return;
    }
    this.api.deleteCategory(category.id).subscribe({
      next: () => {
        this.reloadCategories();
        done?.();
      },
      error: () => {
        alert('حذف دسته‌بندی ناموفق بود');
        done?.();
      },
    });
  }

  private reloadCategories() {
    this.forceReload = true;
    this.fetchPromise = null;
    this.grid()?.refresh({ reset: true });
  }

  private async fetchCategories(force = false): Promise<CategoryRow[]> {
    const restaurantId = this.restaurant()?.id;
    if (!restaurantId) {
      this.categoriesCache = [];
      this.hasFetched = true;
      return [];
    }

    if (!force && this.hasFetched) {
      return this.categoriesCache;
    }

    if (!force && this.fetchPromise) {
      return this.fetchPromise;
    }

    this.fetchPromise = firstValueFrom(this.api.listCategories(restaurantId))
      .then((cats) => {
        this.categoriesCache = (cats as Array<Record<string, unknown>>).map(
          (c) => {
            const translations = (c['translations'] as
              | Array<{ locale?: string; name?: string }>
              | undefined) || [];
            const imageUrl = (c['imageUrl'] as string | null) || null;
            const isActive = c['isActive'] !== false;
            const menuGroup =
              (c['menuGroup'] as CategoryGroup) || CategoryGroup.RESTAURANT;
            return {
              id: String(c['id']),
              nameFa:
                translations.find((t) => t.locale === 'fa-IR')?.name ||
                translations[0]?.name ||
                '',
              nameEn:
                translations.find((t) => t.locale === 'en-US')?.name || '',
              menuGroup,
              groupLabel: categoryGroupLabel(menuGroup, 'fa-IR'),
              imageUrl,
              displayImageUrl: resolveCategoryImageUrl(imageUrl, menuGroup),
              sortOrder: Number(c['sortOrder'] ?? 0),
              isActive,
              statusLabel: isActive ? 'فعال' : 'غیرفعال',
            };
          },
        );
        this.hasFetched = true;
        return this.categoriesCache;
      })
      .catch((err) => {
        this.hasFetched = false;
        this.fetchPromise = null;
        throw err;
      });

    return this.fetchPromise;
  }
}
