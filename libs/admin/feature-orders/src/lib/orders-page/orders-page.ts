import { AsyncPipe, DecimalPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { AXButtonComponent } from '@acorex/components/button';
import { AXChipsComponent } from '@acorex/components/chips';
import { AXPopupService } from '@acorex/components/popup';
import { AXSkeletonComponent } from '@acorex/components/skeleton';
import { AXDateTimeModule } from '@acorex/core/date-time';
import { AXFormatModule } from '@acorex/core/format';
import { AdminRealtimeService } from '@menu/app-layout';
import {
  AuthService,
  MenuApiClient,
  RestaurantContextService,
} from '@menu/shared-api-client';
import { OrderStatus, type OrderDto } from '@menu/shared-domain';
import { merge } from 'rxjs';
import { OrderFormPopupComponent } from '../order-form-popup/order-form-popup';
import type { OrderFormPopupResult } from '../order-form-popup/order-form-popup.types';
import {
  OrderStatusWizardComponent,
  type OrderFlowStatus,
} from '../order-status-wizard/order-status-wizard';

@Component({
  selector: 'menu-orders-page',
  standalone: true,
  imports: [
    AsyncPipe,
    AXFormatModule,
    AXDateTimeModule,
    DecimalPipe,
    AXSkeletonComponent,
    AXButtonComponent,
    AXChipsComponent,
    OrderStatusWizardComponent,
  ],
  templateUrl: './orders-page.html',
  host: { class: 'block' },
})
export class OrdersPageComponent implements OnInit {
  private readonly api = inject(MenuApiClient);
  private readonly auth = inject(AuthService);
  private readonly restaurantCtx = inject(RestaurantContextService);
  private readonly router = inject(Router);
  private readonly popupService = inject(AXPopupService);
  private readonly realtime = inject(AdminRealtimeService);
  private readonly destroyRef = inject(DestroyRef);

  readonly restaurant = this.restaurantCtx.restaurant;
  readonly orders = signal<OrderDto[]>([]);
  readonly loading = signal(true);
  readonly updatingId = signal<string | null>(null);
  readonly updatingTo = signal<OrderFlowStatus | null>(null);

  ngOnInit() {
    if (!this.auth.isAuthenticated()) {
      void this.router.navigateByUrl('/login');
      return;
    }

    const selected = this.restaurantCtx.restaurant();
    if (!selected) {
      void this.router.navigateByUrl('/select-restaurant');
      return;
    }
    this.loadOrders();
    this.realtime.clearNewOrdersBadge();

    merge(this.realtime.orderCreated$, this.realtime.orderUpdated$)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.loadOrders(false));
  }

  loadOrders(showSkeleton = true, clearUpdating = false) {
    const r = this.restaurantCtx.restaurant();
    if (!r) {
      return;
    }
    if (showSkeleton) {
      this.loading.set(true);
    }
    this.api.listOrders(r.id).subscribe({
      next: (orders) => {
        this.orders.set(orders);
        this.loading.set(false);
        if (clearUpdating) {
          this.updatingId.set(null);
          this.updatingTo.set(null);
        }
      },
      error: () => {
        this.orders.set([]);
        this.loading.set(false);
        if (clearUpdating) {
          this.updatingId.set(null);
          this.updatingTo.set(null);
        }
      },
    });
  }

  openCreateOrder() {
    const r = this.restaurantCtx.restaurant();
    if (!r) {
      return;
    }
    void this.popupService
      .open(OrderFormPopupComponent, {
        title: 'ثبت سفارش',
        size: 'md',
        data: { restaurant: r },
      })
      .then((result) => {
        const data = result?.data as OrderFormPopupResult | undefined;
        if (data?.saved) {
          this.loadOrders(true);
        }
      });
  }

  openEditOrder(order: OrderDto) {
    const r = this.restaurantCtx.restaurant();
    if (!r || !this.canEdit(order)) {
      return;
    }
    void this.popupService
      .open(OrderFormPopupComponent, {
        title: 'ویرایش سفارش',
        size: 'md',
        data: { restaurant: r, order },
      })
      .then((result) => {
        const data = result?.data as OrderFormPopupResult | undefined;
        if (data?.saved) {
          this.loadOrders(true);
        }
      });
  }

  canEdit(order: OrderDto) {
    return (
      order.status !== OrderStatus.CANCELLED &&
      order.status !== OrderStatus.SERVED &&
      order.status !== OrderStatus.DRAFT
    );
  }

  onStatusSelect(orderId: string, status: OrderFlowStatus) {
    this.setOrderStatus(orderId, status);
  }

  setOrderStatus(id: string, status: OrderFlowStatus) {
    if (this.updatingId() === id) {
      return;
    }
    this.updatingId.set(id);
    this.updatingTo.set(status);
    this.api.updateOrderStatus(id, status).subscribe({
      next: () => {
        this.loadOrders(false, true);
      },
      error: () => {
        this.updatingId.set(null);
        this.updatingTo.set(null);
      },
    });
  }

  isUpdating(orderId: string) {
    return this.updatingId() === orderId;
  }

  updatingToFor(orderId: string): OrderFlowStatus | null {
    return this.isUpdating(orderId) ? this.updatingTo() : null;
  }

  isCancelled(status: string) {
    return status === OrderStatus.CANCELLED || status === OrderStatus.DRAFT;
  }

  statusLabel(status: string) {
    switch (status) {
      case OrderStatus.SUBMITTED:
        return 'ثبت شده';
      case OrderStatus.PREPARING:
        return 'آماده‌سازی';
      case OrderStatus.READY:
        return 'آماده';
      case OrderStatus.SERVED:
        return 'سرو شده';
      case OrderStatus.CANCELLED:
        return 'لغو شده';
      default:
        return status;
    }
  }

  statusChipColor(status: string) {
    switch (status) {
      case OrderStatus.READY:
        return 'success';
      case OrderStatus.PREPARING:
        return 'secondary';
      case OrderStatus.SERVED:
        return 'success';
      case OrderStatus.CANCELLED:
        return 'danger';
      case OrderStatus.SUBMITTED:
      default:
        return 'primary';
    }
  }

  tableLabel(order: OrderDto) {
    const code = order.table?.code;
    if (!code) {
      return 'بیرون‌بر';
    }
    const label = order.table?.label;
    return label && label !== code ? `میز ${label} (${code})` : `میز ${code}`;
  }

  fulfillmentChipClass(order: OrderDto) {
    const base =
      'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold';
    return order.table?.code
      ? `${base} bg-[rgba(var(--ax-sys-color-primary-50),1)] text-[rgb(var(--ax-sys-color-primary-800))]`
      : `${base} bg-[rgba(var(--ax-sys-color-secondary-50),1)] text-[rgb(var(--ax-sys-color-secondary-800))]`;
  }

  itemName(item: OrderDto['items'][number]) {
    const translations = item.menuItem?.translations || [];
    return (
      translations.find((row) => row.locale === 'fa-IR')?.name ||
      translations[0]?.name ||
      'آیتم'
    );
  }
}
