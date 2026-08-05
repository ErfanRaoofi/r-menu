import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AXButtonComponent } from '@acorex/components/button';
import { AXPopupService } from '@acorex/components/popup';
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
  resolveCategoryImageUrl,
  type RestaurantDto,
} from '@menu/shared-domain';

interface CategoryRow {
  id: string;
  nameFa: string;
  nameEn: string;
  imageUrl: string | null;
  displayImageUrl: string;
  sortOrder: number;
  isActive: boolean;
}

@Component({
  selector: 'menu-categories-page',
  standalone: true,
  imports: [AXButtonComponent],
  templateUrl: './categories-page.html',
  styleUrl: './categories-page.css',
})
export class CategoriesPageComponent implements OnInit {
  private readonly api = inject(MenuApiClient);
  private readonly auth = inject(AuthService);
  private readonly restaurantCtx = inject(RestaurantContextService);
  private readonly router = inject(Router);
  private readonly popupService = inject(AXPopupService);

  readonly restaurant = signal<RestaurantDto | null>(null);
  readonly categories = signal<CategoryRow[]>([]);
  readonly loading = signal(false);

  ngOnInit() {
    if (!this.auth.isAuthenticated()) {
      this.router.navigateByUrl('/login');
      return;
    }

    this.api.listRestaurants().subscribe({
      next: (restaurants) => {
        const selected = this.restaurantCtx.pickRestaurant(restaurants);
        if (!selected) {
          return;
        }
        this.restaurant.set(selected);
        this.reload(selected.id);
      },
      error: () => this.router.navigateByUrl('/login'),
    });
  }

  openAddForm() {
    const r = this.restaurant();
    if (!r) {
      return;
    }
    this.popupService
      .open(CategoryFormPopupComponent, {
        title: 'افزودن دسته‌بندی',
        size: 'md',
        data: { restaurantId: r.id },
      })
      .then((result) => {
        const data = result?.data as CategoryFormPopupResult | undefined;
        if (data?.saved) {
          this.reload(r.id);
        }
      });
  }

  openEditForm(category: CategoryRow) {
    const r = this.restaurant();
    if (!r) {
      return;
    }
    this.popupService
      .open(CategoryFormPopupComponent, {
        title: 'ویرایش دسته‌بندی',
        size: 'md',
        data: {
          restaurantId: r.id,
          category: {
            id: category.id,
            nameFa: category.nameFa,
            nameEn: category.nameEn,
            imageUrl: category.imageUrl,
            sortOrder: category.sortOrder,
            isActive: category.isActive,
          },
        },
      })
      .then((result) => {
        const data = result?.data as CategoryFormPopupResult | undefined;
        if (data?.saved) {
          this.reload(r.id);
        }
      });
  }

  deleteCategory(id: string) {
    const r = this.restaurant();
    if (!r || !confirm('این دسته‌بندی حذف شود؟')) {
      return;
    }
    this.api.deleteCategory(id).subscribe({
      next: () => this.reload(r.id),
    });
  }

  private reload(restaurantId: string) {
    this.loading.set(true);
    this.api.listCategories(restaurantId).subscribe({
      next: (cats) => {
        this.categories.set(
          (cats as any[]).map((c) => {
            const imageUrl = c.imageUrl || null;
            return {
              id: c.id,
              nameFa:
                c.translations?.find((t: any) => t.locale === 'fa-IR')?.name ||
                c.translations?.[0]?.name ||
                '',
              nameEn:
                c.translations?.find((t: any) => t.locale === 'en-US')?.name ||
                '',
              imageUrl,
              displayImageUrl: resolveCategoryImageUrl(imageUrl),
              sortOrder: c.sortOrder ?? 0,
              isActive: c.isActive !== false,
            };
          }),
        );
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
