import { Injectable, inject, signal } from '@angular/core';
import type { RestaurantDto } from '@menu/shared-domain';
import { AuthService } from './auth.service';

const SELECTED_RESTAURANT_KEY = 'selectedRestaurantId';

@Injectable({ providedIn: 'root' })
export class RestaurantContextService {
  private readonly auth = inject(AuthService);
  readonly selectedId = signal<string | null>(this.readStoredId());

  isSuperAdmin(): boolean {
    return this.auth.isSuperAdmin();
  }

  pickRestaurant(restaurants: RestaurantDto[]): RestaurantDto | null {
    if (!restaurants.length) {
      return null;
    }
    const stored = this.selectedId();
    const match = stored
      ? restaurants.find((r) => r.id === stored)
      : undefined;
    const chosen = match || restaurants[0];
    this.setSelected(chosen.id);
    return chosen;
  }

  setSelected(id: string) {
    this.selectedId.set(id);
    localStorage.setItem(SELECTED_RESTAURANT_KEY, id);
  }

  private readStoredId(): string | null {
    if (typeof localStorage === 'undefined') {
      return null;
    }
    return localStorage.getItem(SELECTED_RESTAURANT_KEY);
  }
}
