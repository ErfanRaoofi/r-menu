import { Injectable, inject, signal } from '@angular/core';
import type { RestaurantDto } from '@menu/shared-domain';
import { AuthService } from './auth.service';
import { DocumentBrandService } from './document-brand.service';

const SELECTED_RESTAURANT_KEY = 'selectedRestaurant';

@Injectable({ providedIn: 'root' })
export class RestaurantContextService {
  private readonly auth = inject(AuthService);
  private readonly documentBrand = inject(DocumentBrandService);

  readonly restaurant = signal<RestaurantDto | null>(this.readStoredRestaurant());
  readonly selectedId = signal<string | null>(this.restaurant()?.id ?? null);

  isSuperAdmin(): boolean {
    return this.auth.isSuperAdmin();
  }

  /**
   * Prefer the stored restaurant when still present in the list;
   * otherwise fall back to the first restaurant and persist it.
   */
  pickRestaurant(restaurants: RestaurantDto[]): RestaurantDto | null {
    if (!restaurants.length) {
      this.clearRestaurant();
      return null;
    }

    const storedId = this.selectedId() ?? this.restaurant()?.id;
    const match = storedId
      ? restaurants.find((r) => r.id === storedId)
      : undefined;
    const chosen = match || restaurants[0];
    this.setRestaurant(chosen);
    return chosen;
  }

  setRestaurant(restaurant: RestaurantDto) {
    this.restaurant.set(restaurant);
    this.selectedId.set(restaurant.id);
    this.writeStoredRestaurant(restaurant);
    this.documentBrand.applyFromRestaurant(restaurant);
  }

  clearRestaurant() {
    this.restaurant.set(null);
    this.selectedId.set(null);
    this.removeStoredRestaurant();
    this.documentBrand.reset();
  }

  private readStoredRestaurant(): RestaurantDto | null {
    if (typeof localStorage === 'undefined') {
      return null;
    }

    const raw = localStorage.getItem(SELECTED_RESTAURANT_KEY);
    if (!raw) {
      // Migrate legacy id-only key if present.
      const legacyId = localStorage.getItem('selectedRestaurantId');
      if (legacyId) {
        localStorage.removeItem('selectedRestaurantId');
      }
      return null;
    }

    try {
      const parsed = JSON.parse(raw) as RestaurantDto;
      if (!parsed?.id || !parsed?.name) {
        localStorage.removeItem(SELECTED_RESTAURANT_KEY);
        return null;
      }
      return parsed;
    } catch {
      localStorage.removeItem(SELECTED_RESTAURANT_KEY);
      return null;
    }
  }

  private writeStoredRestaurant(restaurant: RestaurantDto) {
    if (typeof localStorage === 'undefined') {
      return;
    }
    localStorage.setItem(SELECTED_RESTAURANT_KEY, JSON.stringify(restaurant));
    localStorage.removeItem('selectedRestaurantId');
  }

  private removeStoredRestaurant() {
    if (typeof localStorage === 'undefined') {
      return;
    }
    localStorage.removeItem(SELECTED_RESTAURANT_KEY);
    localStorage.removeItem('selectedRestaurantId');
  }
}
