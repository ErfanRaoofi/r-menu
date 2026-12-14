import { AsyncPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { AXButtonComponent } from '@acorex/components/button';
import { AXChipsComponent } from '@acorex/components/chips';
import { AXLoadingComponent } from '@acorex/components/loading';
import { AXSkeletonComponent } from '@acorex/components/skeleton';
import { AXDateTimeModule } from '@acorex/core/date-time';
import { AXFormatModule } from '@acorex/core/format';import { AdminRealtimeService } from '@menu/app-layout';
import {
  AuthService,
  MenuApiClient,
  RestaurantContextService,
} from '@menu/shared-api-client';
import { WaiterCallStatus, type WaiterCallDto } from '@menu/shared-domain';

@Component({
  selector: 'menu-calls-page',
  standalone: true,
  imports: [
    AsyncPipe,
    AXFormatModule,
    AXDateTimeModule,
    AXSkeletonComponent,
    AXButtonComponent,
    AXChipsComponent,
    AXLoadingComponent,
  ],
  templateUrl: './calls-page.html',
  host: { class: 'block' },
})
export class CallsPageComponent implements OnInit {
  private readonly api = inject(MenuApiClient);
  private readonly auth = inject(AuthService);
  private readonly restaurantCtx = inject(RestaurantContextService);
  private readonly router = inject(Router);
  private readonly realtime = inject(AdminRealtimeService);
  private readonly destroyRef = inject(DestroyRef);

  readonly restaurant = this.restaurantCtx.restaurant;
  readonly calls = signal<WaiterCallDto[]>([]);
  readonly loading = signal(true);
  readonly acknowledgingId = signal<string | null>(null);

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
    this.loadCalls();

    this.realtime.waiterCall$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.loadCalls(false));
  }

  loadCalls(showSkeleton = true) {
    const r = this.restaurantCtx.restaurant();
    if (!r) {
      return;
    }
    if (showSkeleton) {
      this.loading.set(true);
    }
    this.api.listCalls(r.id).subscribe({
      next: (calls) => {
        this.calls.set(calls);
        this.loading.set(false);
        this.acknowledgingId.set(null);
      },
      error: () => {
        this.calls.set([]);
        this.loading.set(false);
        this.acknowledgingId.set(null);
      },
    });
  }

  ackCall(id: string) {
    if (this.acknowledgingId() === id) {
      return;
    }
    this.acknowledgingId.set(id);
    this.api.updateCallStatus(id, WaiterCallStatus.ACKNOWLEDGED).subscribe({
      next: () => this.loadCalls(false),
      error: () => this.acknowledgingId.set(null),
    });
  }

  isAcknowledging(id: string) {
    return this.acknowledgingId() === id;
  }

  tableLabel(call: WaiterCallDto) {
    return call.table?.label || call.table?.code || call.tableId;
  }

  statusLabel(status: WaiterCallStatus) {
    switch (status) {
      case WaiterCallStatus.PENDING:
        return 'در انتظار';
      case WaiterCallStatus.ACKNOWLEDGED:
        return 'دیده شد';
      case WaiterCallStatus.CLOSED:
        return 'بسته شده';
      default:
        return status;
    }
  }

  statusChipColor(status: WaiterCallStatus): string {
    switch (status) {
      case WaiterCallStatus.PENDING:
        return 'warning';
      case WaiterCallStatus.ACKNOWLEDGED:
        return 'success';
      case WaiterCallStatus.CLOSED:
        return 'secondary';
      default:
        return 'secondary';
    }
  }
}
