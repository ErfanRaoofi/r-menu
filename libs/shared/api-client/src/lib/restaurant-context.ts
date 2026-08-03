import { Injectable, signal } from '@angular/core';
import type { AuthUser, RestaurantDto } from '@menu/shared-domain';

const SELECTED_RESTAURANT_KEY = 'selectedRestaurantId';

@Injectable({ providedIn: 'root' })
export class RestaurantContextService {
  readonly selectedId = signal<string | null>(this.readStoredId());

  getAuthUser(): AuthUser | null {
    try {
      const raw = localStorage.getItem('authUser');
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  }

  isSuperAdmin(): boolean {
    return !!this.getAuthUser()?.roles.some((r) => r.role === 'SUPER_ADMIN');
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
