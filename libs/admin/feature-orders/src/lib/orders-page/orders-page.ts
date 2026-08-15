import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MenuApiClient, AuthService, RestaurantContextService } from '@menu/shared-api-client';
import { OrderStatus } from '@menu/shared-domain';

@Component({
  selector: 'menu-orders-page',
  standalone: true,
  imports: [DatePipe, DecimalPipe],
  templateUrl: './orders-page.html',
  styleUrl: './orders-page.css',
})
export class OrdersPageComponent implements OnInit {
  private readonly api = inject(MenuApiClient);
  private readonly auth = inject(AuthService);
  private readonly restaurantCtx = inject(RestaurantContextService);
  private readonly router = inject(Router);

  readonly restaurant = this.restaurantCtx.restaurant;
  readonly orders = signal<any[]>([]);

  ngOnInit() {
    if (!this.auth.isAuthenticated()) {
      this.router.navigateByUrl('/login');
      return;
    }

    const selected = this.restaurantCtx.restaurant();
    if (!selected) {
      this.router.navigateByUrl('/select-restaurant');
      return;
    }
    this.loadOrders();
  }

  loadOrders() {
    const r = this.restaurantCtx.restaurant();
    if (!r) {
      return;
    }
    this.api.listOrders(r.id).subscribe((orders) => this.orders.set(orders as any[]));
  }

  setOrderStatus(id: string, status: string) {
    this.api.updateOrderStatus(id, status).subscribe(() => this.loadOrders());
  }

  statusLabel(status: string) {
    switch (status) {
      case OrderStatus.SUBMITTED:
        return 'ثبت شده';
      case OrderStatus.PREPARING:
        return 'در حال آماده‌سازی';
      case OrderStatus.READY:
        return 'آماده تحویل';
      case OrderStatus.SERVED:
        return 'سرو شده';
      case OrderStatus.CANCELLED:
        return 'لغو شده';
      default:
        return status;
    }
  }

  statusTone(status: string) {
    switch (status) {
      case OrderStatus.READY:
        return 'ready';
      case OrderStatus.PREPARING:
        return 'preparing';
      case OrderStatus.SERVED:
        return 'served';
      case OrderStatus.CANCELLED:
        return 'cancelled';
      default:
        return 'new';
    }
  }
}
