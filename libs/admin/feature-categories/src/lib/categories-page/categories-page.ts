import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AXButtonComponent } from '@acorex/components/button';
import { MenuApiClient, RestaurantContextService } from '@menu/shared-api-client';
import type { RestaurantDto } from '@menu/shared-domain';

interface CategoryRow {
  id: string;
  nameFa: string;
  nameEn: string;
  sortOrder: number;
  isActive: boolean;
}

@Component({
  selector: 'menu-categories-page',
  standalone: true,
  imports: [FormsModule, AXButtonComponent],
  templateUrl: './categories-page.html',
  styleUrl: './categories-page.css',
})
export class CategoriesPageComponent implements OnInit {
  private readonly api = inject(MenuApiClient);
  private readonly restaurantCtx = inject(RestaurantContextService);
  private readonly router = inject(Router);

  readonly restaurant = signal<RestaurantDto | null>(null);
  readonly categories = signal<CategoryRow[]>([]);
  readonly showAddForm = signal(false);
  readonly loading = signal(false);

  newCategoryFa = '';
  newCategoryEn = '';

  ngOnInit() {
    if (!localStorage.getItem('accessToken')) {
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
    this.showAddForm.set(true);
  }

  cancelAdd() {
    this.showAddForm.set(false);
    this.newCategoryFa = '';
    this.newCategoryEn = '';
  }

  addCategory() {
    const r = this.restaurant();
    if (!r || !this.newCategoryFa.trim()) {
      return;
    }

    this.loading.set(true);
    this.api
      .createCategory({
        restaurantId: r.id,
        translations: [
          { locale: 'fa-IR', name: this.newCategoryFa.trim() },
          {
            locale: 'en-US',
            name: (this.newCategoryEn || this.newCategoryFa).trim(),
          },
        ],
      })
      .subscribe({
        next: () => {
          this.cancelAdd();
          this.reload(r.id);
        },
        error: () => this.loading.set(false),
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
          (cats as any[]).map((c) => ({
            id: c.id,
            nameFa:
              c.translations?.find((t: any) => t.locale === 'fa-IR')?.name ||
              c.translations?.[0]?.name ||
              '',
            nameEn:
              c.translations?.find((t: any) => t.locale === 'en-US')?.name ||
              '',
            sortOrder: c.sortOrder ?? 0,
            isActive: c.isActive !== false,
          })),
        );
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
