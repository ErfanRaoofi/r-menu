import { isPlatformBrowser } from '@angular/common';
import {
  Component,
  OnInit,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AXLoadingComponent } from '@acorex/components/loading';
import { MenuApiClient } from '@menu/shared-api-client';
import { PublicShellService } from '@menu/web-app-layout';

const STATUS_FLOW = ['SUBMITTED', 'PREPARING', 'READY', 'SERVED'] as const;

@Component({
  selector: 'menu-order-status-page',
  standalone: true,
  imports: [AXLoadingComponent],
  templateUrl: './order-status-page.html',
  styleUrl: './order-status-page.css',
})
export class OrderStatusPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(MenuApiClient);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly shell = inject(PublicShellService);

  readonly order = signal<{
    id: string;
    status: string;
    totalAmount: number;
    items?: unknown[];
  } | null>(null);

  readonly loading = signal(true);

  readonly steps = computed(() => {
    const status = this.order()?.status || '';
    const currentIndex = STATUS_FLOW.indexOf(
      status as (typeof STATUS_FLOW)[number],
    );
    return STATUS_FLOW.map((key, index) => ({
      key,
      label: this.statusLabel(key),
      done: currentIndex >= index,
      current: currentIndex === index,
    }));
  });

  ngOnInit() {
    this.shell.setOrderContext(this.shell.locale());
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.loading.set(false);
      return;
    }
    this.api.getOrder(id).subscribe({
      next: (order) => {
        this.order.set({
          id: order.id,
          status: order.status,
          totalAmount: order.totalAmount,
          items: order.items,
        });
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  isFa() {
    return this.shell.locale() === 'fa-IR';
  }

  isCancelled(status: string) {
    return status === 'CANCELLED' || status === 'DRAFT';
  }

  backToMenu() {
    const slug = this.shell.slug();
    const table = this.shell.tableCode();
    if (table) {
      void this.router.navigate(['/r', slug, 'table', table]);
      return;
    }
    void this.router.navigate(['/r', slug]);
  }

  formatPrice(value: number) {
    try {
      return new Intl.NumberFormat(this.shell.locale(), {
        style: 'currency',
        currency: 'IRR',
        maximumFractionDigits: 0,
      }).format(value);
    } catch {
      return `${Math.round(value).toLocaleString('fa-IR')} ریال`;
    }
  }

  statusLabel(status: string) {
    if (!this.isFa()) {
      return status;
    }
    const map: Record<string, string> = {
      DRAFT: 'پیش‌نویس',
      SUBMITTED: 'ثبت شد',
      PREPARING: 'در حال آماده‌سازی',
      READY: 'آماده تحویل',
      SERVED: 'سرو شد',
      CANCELLED: 'لغو شد',
    };
    return map[status] || status;
  }
}
