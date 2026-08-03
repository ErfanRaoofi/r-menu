import { CurrencyPipe, NgIf, isPlatformBrowser } from '@angular/common';
import { Component, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MenuApiClient } from '@menu/shared-api-client';

@Component({
  selector: 'app-order-status-page',
  standalone: true,
  imports: [NgIf, CurrencyPipe, RouterLink],
  template: `
    <div class="mx-auto max-w-lg px-4 py-16 text-center" *ngIf="order() as o">
      <p class="text-sm uppercase tracking-[0.2em] text-[var(--color-brand-secondary)]">
        Order
      </p>
      <h1 class="mt-3 text-3xl font-bold text-[var(--color-brand)]">
        {{ o.status }}
      </h1>
      <p class="mt-4 text-lg">
        {{ o.totalAmount | currency: 'IRR':'symbol-narrow':'1.0-0' }}
      </p>
      <p class="mt-2 text-sm opacity-70">#{{ o.id }}</p>
      <a
        routerLink="/"
        class="mt-8 inline-block rounded-lg bg-[var(--color-brand)] px-5 py-2.5 text-white"
      >
        بازگشت به منو
      </a>
    </div>
  `,
})
export class OrderStatusPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(MenuApiClient);
  private readonly platformId = inject(PLATFORM_ID);
  readonly order = signal<{
    id: string;
    status: string;
    totalAmount: number;
  } | null>(null);

  ngOnInit() {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      return;
    }
    this.api.getOrder(id).subscribe({
      next: (order) =>
        this.order.set({
          id: order.id,
          status: order.status,
          totalAmount: Number(order.totalAmount),
        }),
    });
  }
}
