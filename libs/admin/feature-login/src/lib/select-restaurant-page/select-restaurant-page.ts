import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AXButtonComponent } from '@acorex/components/button';
import { AXLoadingComponent } from '@acorex/components/loading';
import {
  AuthService,
  MenuApiClient,
  RestaurantContextService,
  AdminNavMenuService,
} from '@menu/shared-api-client';
import type { RestaurantDto } from '@menu/shared-domain';
import { resolveMediaUrl } from '@menu/shared-domain';
import { applyDocumentLocale } from '@menu/ui-acorex-setup';

@Component({
  selector: 'menu-select-restaurant-page',
  standalone: true,
  imports: [AXButtonComponent, AXLoadingComponent],
  templateUrl: './select-restaurant-page.html',
  styleUrl: './select-restaurant-page.css',
})
export class SelectRestaurantPageComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly api = inject(MenuApiClient);
  private readonly restaurantCtx = inject(RestaurantContextService);
  private readonly navMenus = inject(AdminNavMenuService);
  private readonly router = inject(Router);

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly restaurants = signal<RestaurantDto[]>([]);
  readonly selectingId = signal<string | null>(null);

  constructor() {
    applyDocumentLocale('fa-IR');
  }

  ngOnInit() {
    if (!this.auth.isAuthenticated()) {
      void this.router.navigateByUrl('/login');
      return;
    }
    this.loadRestaurants();
  }

  logoUrl(url: string | null | undefined) {
    return resolveMediaUrl(url);
  }

  selectRestaurant(restaurant: RestaurantDto) {
    if (this.selectingId()) {
      return;
    }
    this.selectingId.set(restaurant.id);
    this.restaurantCtx.setRestaurant(restaurant);
    this.navMenus.load(restaurant.id).subscribe({
      next: () => void this.router.navigateByUrl('/menu'),
      error: () => void this.router.navigateByUrl('/menu'),
    });
  }

  logout() {
    this.navMenus.clear();
    this.auth.logout();
  }

  reload() {
    this.loadRestaurants();
  }

  private loadRestaurants() {
    this.loading.set(true);
    this.error.set(null);

    this.api.listRestaurants().subscribe({
      next: (list) => {
        const active = list.filter((r) => r.isActive !== false);
        this.restaurants.set(active);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('دریافت لیست سازمان‌ها ناموفق بود.');
      },
    });
  }
}
