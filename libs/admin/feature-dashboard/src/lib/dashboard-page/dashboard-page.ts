import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AXSkeletonComponent } from '@acorex/components/skeleton';
import {
  AuthService,
  MenuApiClient,
  RestaurantContextService,
} from '@menu/shared-api-client';
import { OrderStatus, WaiterCallStatus } from '@menu/shared-domain';
import { catchError, forkJoin, of } from 'rxjs';

interface DashboardOrder {
  id: string;
  status: string;
  totalAmount: number;
  createdAt: string;
  tableCode?: string;
}

interface DashboardCall {
  id: string;
  status: string;
  createdAt: string;
  tableCode?: string;
}

interface DashboardItem {
  id: string;
  name: string;
  price: number;
  imageUrl: string | null;
  isPopular: boolean;
  isAvailable: boolean;
}

@Component({
  selector: 'menu-dashboard-page',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
    RouterLink,
    AXSkeletonComponent,
  ],
  templateUrl: './dashboard-page.html',
  styleUrl: './dashboard-page.css',
})
export class DashboardPageComponent implements OnInit {
  private readonly api = inject(MenuApiClient);
  private readonly auth = inject(AuthService);
  private readonly restaurantCtx = inject(RestaurantContextService);
  private readonly router = inject(Router);

  readonly restaurant = this.restaurantCtx.restaurant;
  readonly user = this.auth.user;
  readonly loading = signal(true);

  readonly orders = signal<DashboardOrder[]>([]);
  readonly calls = signal<DashboardCall[]>([]);
  readonly items = signal<DashboardItem[]>([]);
  readonly categoryCount = signal(0);

  readonly firstName = computed(() => {
    const name = this.user()?.fullName?.trim() || '';
    return name.split(/\s+/)[0] || 'میزبان';
  });

  readonly greeting = computed(() => {
    const hour = new Date().getHours();
    if (hour < 12) {
      return 'صبح بخیر';
    }
    if (hour < 17) {
      return 'ظهر بخیر';
    }
    if (hour < 21) {
      return 'عصر بخیر';
    }
    return 'شب بخیر';
  });

  readonly pendingOrders = computed(() =>
    this.orders().filter((order) =>
      ['SUBMITTED', 'PREPARING', 'READY'].includes(order.status),
    ),
  );

  readonly pendingCalls = computed(() =>
    this.calls().filter((call) => call.status === WaiterCallStatus.PENDING),
  );

  readonly popularItems = computed(() =>
    this.items()
      .filter((item) => item.isPopular && item.isAvailable)
      .slice(0, 6),
  );

  readonly recentOrders = computed(() =>
    [...this.orders()]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
      .slice(0, 5),
  );

  readonly todayOrderCount = computed(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return this.orders().filter(
      (order) => new Date(order.createdAt).getTime() >= today.getTime(),
    ).length;
  });

  readonly availableItemCount = computed(
    () => this.items().filter((item) => item.isAvailable).length,
  );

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

    this.loadOverview(selected.id);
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
      case WaiterCallStatus.PENDING:
        return 'در انتظار';
      case WaiterCallStatus.ACKNOWLEDGED:
        return 'دیده شد';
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
      case WaiterCallStatus.PENDING:
        return 'pending';
      default:
        return 'new';
    }
  }

  private loadOverview(restaurantId: string) {
    this.loading.set(true);

    forkJoin({
      orders: this.api.listOrders(restaurantId).pipe(catchError(() => of([]))),
      calls: this.api.listCalls(restaurantId).pipe(catchError(() => of([]))),
      categories: this.api
        .listCategories(restaurantId)
        .pipe(catchError(() => of([]))),
      items: this.api.listItems(restaurantId).pipe(catchError(() => of([]))),
    }).subscribe({
      next: ({ orders, calls, categories, items }) => {
        this.orders.set(
          (orders as Array<Record<string, unknown>>).map((order) => ({
            id: String(order['id']),
            status: String(order['status'] ?? ''),
            totalAmount: Number(order['totalAmount'] ?? 0),
            createdAt: String(order['createdAt'] ?? ''),
            tableCode: this.tableCodeOf(order),
          })),
        );
        this.calls.set(
          (calls as Array<Record<string, unknown>>).map((call) => ({
            id: String(call['id']),
            status: String(call['status'] ?? ''),
            createdAt: String(call['createdAt'] ?? ''),
            tableCode: this.tableCodeOf(call),
          })),
        );
        this.categoryCount.set((categories as unknown[]).length);
        this.items.set(
          (items as Array<Record<string, unknown>>).map((item) => {
            const translations = (item['translations'] as Array<Record<string, unknown>>) ?? [];
            const fa =
              translations.find((row) => row['locale'] === 'fa-IR') ||
              translations[0];
            return {
              id: String(item['id']),
              name: String(fa?.['name'] ?? item['id']),
              price: Number(item['price'] ?? 0),
              imageUrl: this.resolveImageUrl(
                (item['imageUrl'] as string | null) ?? null,
              ),
              isPopular: !!item['isPopular'],
              isAvailable: item['isAvailable'] !== false,
            };
          }),
        );
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  private tableCodeOf(row: Record<string, unknown>) {
    const table = row['table'] as Record<string, unknown> | undefined;
    if (table?.['code']) {
      return String(table['code']);
    }
    if (row['tableCode']) {
      return String(row['tableCode']);
    }
    return undefined;
  }

  private resolveImageUrl(url: string | null) {
    if (!url) {
      return null;
    }
    if (url.startsWith('/uploads/')) {
      return `/api/v1/uploads/file/${url.slice('/uploads/'.length)}`;
    }
    return url;
  }
}
