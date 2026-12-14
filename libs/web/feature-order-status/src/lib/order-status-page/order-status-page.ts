import { isPlatformBrowser } from '@angular/common';
import {
  Component,
  DestroyRef,
  OnInit,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { AXSkeletonComponent } from '@acorex/components/skeleton';
import { MenuApiClient } from '@menu/shared-api-client';
import { resolveMediaUrl, type OrderDto } from '@menu/shared-domain';
import { guestCopy, PublicShellService } from '@menu/web-app-layout';
import {
  catchError,
  distinctUntilChanged,
  filter,
  interval,
  map,
  of,
  startWith,
  switchMap,
  tap,
} from 'rxjs';

const STATUS_FLOW = ['SUBMITTED', 'PREPARING', 'READY', 'SERVED'] as const;
const OPEN_STATUSES = new Set(['SUBMITTED', 'PREPARING', 'READY']);

@Component({
  selector: 'menu-order-status-page',
  standalone: true,
  imports: [AXSkeletonComponent],
  templateUrl: './order-status-page.html',
  host: { class: 'block h-full' },
})
export class OrderStatusPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(MenuApiClient);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly shell = inject(PublicShellService);

  readonly order = signal<OrderDto | null>(null);
  readonly loading = signal(true);
  readonly copy = computed(() => guestCopy(this.shell.locale()));

  readonly steps = computed(() => {
    const status = this.order()?.status || '';
    const currentIndex = STATUS_FLOW.indexOf(
      status as (typeof STATUS_FLOW)[number],
    );
    return STATUS_FLOW.map((key, index) => ({
      key,
      label: this.statusLabel(key),
      done: currentIndex > index,
      current: currentIndex === index,
    }));
  });

  ngOnInit() {
    this.shell.setOrderContext(this.shell.locale());
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.route.paramMap
      .pipe(
        map((params) => params.get('id')),
        filter((id): id is string => !!id),
        distinctUntilChanged(),
        tap((id) => {
          this.loading.set(true);
          this.order.set(null);
          this.shell.rememberOrder(this.shell.slug(), id);
        }),
        switchMap((id) =>
          interval(5000).pipe(
            startWith(0),
            switchMap(() =>
              this.api.getOrder(id).pipe(
                catchError(() => of(null)),
                map((order) => ({ id, order })),
              ),
            ),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ id, order }) => {
        if (!order) {
          this.loading.set(false);
          return;
        }
        this.applyOrder(order);
        this.loading.set(false);
        this.redirectIfNewerActive(id);
      });
  }

  private applyOrder(order: OrderDto) {
    this.order.set(order);
    if (order.restaurant?.name) {
      this.shell.restaurantName.set(order.restaurant.name);
    }
    if (order.restaurant?.logoUrl) {
      this.shell.restaurantLogo.set(resolveMediaUrl(order.restaurant.logoUrl));
    }
    const slug = order.restaurant?.slug || this.shell.slug();
    if (order.restaurant?.slug) {
      this.shell.slug.set(order.restaurant.slug);
    }
    if (order.table?.code) {
      this.shell.setTable(order.table.code, order.table.label);
    } else {
      this.shell.setTakeaway();
    }

    if (OPEN_STATUSES.has(order.status)) {
      this.shell.rememberOrder(slug, order.id, order.table?.code);
      return;
    }

    this.shell.clearActiveOrder(slug, order.table?.code);
    this.followNewerActiveOrder(slug, order.table?.code, order.id);
  }

  private redirectIfNewerActive(currentId: string) {
    const slug = this.shell.slug();
    const tableCode = this.shell.tableCode();
    if (!tableCode) {
      return;
    }
    this.api
      .getActivePublicOrder(slug, tableCode)
      .pipe(catchError(() => of(null)))
      .subscribe((active) => {
        if (
          !active?.id ||
          active.id === currentId ||
          this.route.snapshot.paramMap.get('id') !== currentId
        ) {
          return;
        }
        this.shell.rememberOrder(
          slug,
          active.id,
          active.table?.code || tableCode,
        );
        void this.router.navigate(['/order', active.id], {
          replaceUrl: true,
        });
      });
  }

  private followNewerActiveOrder(
    slug: string,
    tableCode: string | null | undefined,
    currentId: string,
  ) {
    if (!tableCode) {
      return;
    }
    this.api
      .getActivePublicOrder(slug, tableCode)
      .pipe(catchError(() => of(null)))
      .subscribe((active) => {
        if (!active?.id || active.id === currentId) {
          return;
        }
        this.shell.rememberOrder(slug, active.id, tableCode);
        void this.router.navigate(['/order', active.id], {
          replaceUrl: true,
        });
      });
  }

  isCancelled(status: string) {
    return status === 'CANCELLED' || status === 'DRAFT';
  }

  itemName(item: NonNullable<OrderDto['items']>[number]) {
    const translations = item.menuItem?.translations || [];
    const locale = this.shell.locale();
    return (
      translations.find((row) => row.locale === locale)?.name ||
      translations[0]?.name ||
      ''
    );
  }

  itemImage(item: NonNullable<OrderDto['items']>[number]) {
    return resolveMediaUrl(item.menuItem?.imageUrl);
  }

  formatWhen(value?: string) {
    if (!value) {
      return '';
    }
    try {
      return new Intl.DateTimeFormat(this.shell.locale(), {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(value));
    } catch {
      return value;
    }
  }

  lineAmount(item: NonNullable<OrderDto['items']>[number]) {
    return Number(item.unitPrice) * item.quantity;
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
      }).format(Number(value) || 0);
    } catch {
      return `${Math.round(Number(value) || 0).toLocaleString('fa-IR')} ریال`;
    }
  }

  statusLabel(status: string) {
    return this.copy().status[status] || status;
  }

  restaurantName(order: OrderDto) {
    return order.restaurant?.name || this.shell.restaurantName() || '';
  }

  tableText(order: OrderDto) {
    const code = order.table?.code;
    if (!code) {
      return this.copy().takeaway;
    }
    const label = order.table?.label;
    return label && label !== code ? `${label} (${code})` : code;
  }
}
