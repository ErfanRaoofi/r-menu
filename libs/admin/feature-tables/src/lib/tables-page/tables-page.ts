import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AXSkeletonComponent } from '@acorex/components/skeleton';
import {
  AuthService,
  MenuApiClient,
  RestaurantContextService,
} from '@menu/shared-api-client';
import type { TableDto } from '@menu/shared-domain';

@Component({
  selector: 'menu-tables-page',
  standalone: true,
  imports: [FormsModule, AXSkeletonComponent],
  templateUrl: './tables-page.html',
  host: { class: 'block' },
})
export class TablesPageComponent implements OnInit {
  private readonly api = inject(MenuApiClient);
  private readonly auth = inject(AuthService);
  private readonly restaurantCtx = inject(RestaurantContextService);
  private readonly router = inject(Router);

  readonly restaurant = this.restaurantCtx.restaurant;
  readonly tables = signal<TableDto[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly copiedId = signal<string | null>(null);

  newCode = '';
  newLabel = '';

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
    this.loadTables();
  }

  loadTables() {
    const r = this.restaurantCtx.restaurant();
    if (!r) {
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    this.api.listTables(r.id).subscribe({
      next: (tables) => {
        this.tables.set(tables);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('بارگذاری میزها ناموفق بود.');
      },
    });
  }

  addTable() {
    const r = this.restaurantCtx.restaurant();
    const code = this.newCode.trim();
    if (!r || !code || this.saving()) {
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    this.api
      .createTable({
        restaurantId: r.id,
        code,
        label: this.newLabel.trim() || undefined,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.newCode = '';
          this.newLabel = '';
          this.loadTables();
        },
        error: () => {
          this.saving.set(false);
          this.error.set('ثبت میز ناموفق بود. کد تکراری نباشد.');
        },
      });
  }

  removeTable(table: TableDto) {
    if (!confirm(`میز «${table.label || table.code}» حذف شود؟`)) {
      return;
    }
    this.api.deleteTable(table.id).subscribe({
      next: () => this.loadTables(),
      error: () => this.error.set('حذف میز ناموفق بود.'),
    });
  }

  guestPath(table: TableDto) {
    const slug = this.restaurant()?.slug;
    if (!slug) {
      return '';
    }
    return `/r/${slug}/table/${table.code}`;
  }

  async copyGuestPath(table: TableDto) {
    const path = this.guestPath(table);
    if (!path || typeof navigator === 'undefined') {
      return;
    }
    try {
      await navigator.clipboard.writeText(path);
      this.copiedId.set(table.id);
      setTimeout(() => {
        if (this.copiedId() === table.id) {
          this.copiedId.set(null);
        }
      }, 1600);
    } catch {
      this.error.set('کپی لینک انجام نشد.');
    }
  }
}
