import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MenuApiClient, AuthService, RestaurantContextService } from '@menu/shared-api-client';
import type { RestaurantDto } from '@menu/shared-domain';

@Component({
  selector: 'menu-orders-page',
  standalone: true,
  imports: [DatePipe, CurrencyPipe],
  templateUrl: './orders-page.html',
  styleUrl: './orders-page.css',
})
export class OrdersPageComponent implements OnInit {
  private readonly api = inject(MenuApiClient);
  private readonly auth = inject(AuthService);
  private readonly restaurantCtx = inject(RestaurantContextService);
  private readonly router = inject(Router);

  readonly restaurant = signal<RestaurantDto | null>(null);
  readonly orders = signal<any[]>([]);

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
        this.loadOrders();
      },
      error: () => this.router.navigateByUrl('/login'),
    });
  }

  loadOrders() {
    const r = this.restaurant();
    if (!r) {
      return;
    }
    this.api.listOrders(r.id).subscribe((orders) => this.orders.set(orders as any[]));
  }

  setOrderStatus(id: string, status: string) {
    this.api.updateOrderStatus(id, status).subscribe(() => this.loadOrders());
  }
}
