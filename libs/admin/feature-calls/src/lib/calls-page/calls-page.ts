import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MenuApiClient, AuthService, RestaurantContextService } from '@menu/shared-api-client';
import type { RestaurantDto } from '@menu/shared-domain';

@Component({
  selector: 'menu-calls-page',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './calls-page.html',
  styleUrl: './calls-page.css',
})
export class CallsPageComponent implements OnInit {
  private readonly api = inject(MenuApiClient);
  private readonly auth = inject(AuthService);
  private readonly restaurantCtx = inject(RestaurantContextService);
  private readonly router = inject(Router);

  readonly restaurant = signal<RestaurantDto | null>(null);
  readonly calls = signal<any[]>([]);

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
        this.loadCalls();
      },
      error: () => this.router.navigateByUrl('/login'),
    });
  }

  loadCalls() {
    const r = this.restaurant();
    if (!r) {
      return;
    }
    this.api.listCalls(r.id).subscribe((calls) => this.calls.set(calls as any[]));
  }

  ackCall(id: string) {
    this.api.updateCallStatus(id, 'ACKNOWLEDGED').subscribe(() => this.loadCalls());
  }
}
