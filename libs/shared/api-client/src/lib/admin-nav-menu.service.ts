import { Injectable, inject, signal } from '@angular/core';
import type { AdminNavMenuDto } from '@menu/shared-domain';
import { tap } from 'rxjs';
import { MenuApiClient } from './shared-api-client';
import { RestaurantContextService } from './restaurant-context';

@Injectable({ providedIn: 'root' })
export class AdminNavMenuService {
  private readonly api = inject(MenuApiClient);
  private readonly restaurantCtx = inject(RestaurantContextService);

  private readonly itemsSignal = signal<AdminNavMenuDto[]>([]);
  private readonly loadingSignal = signal(false);
  private readonly errorSignal = signal<string | null>(null);

  readonly items = this.itemsSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();

  load(restaurantId?: string | null) {
    const rid =
      restaurantId === undefined
        ? this.restaurantCtx.selectedId()
        : restaurantId;

    this.loadingSignal.set(true);
    this.errorSignal.set(null);

    return this.api.listMyNavMenus(rid).pipe(
      tap({
        next: (items) => {
          this.itemsSignal.set(items);
          this.loadingSignal.set(false);
        },
        error: () => {
          this.itemsSignal.set([]);
          this.loadingSignal.set(false);
          this.errorSignal.set('بارگذاری منو ناموفق بود.');
        },
      }),
    );
  }

  clear() {
    this.itemsSignal.set([]);
    this.errorSignal.set(null);
  }
}
