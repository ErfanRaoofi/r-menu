import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MenuApiClient, AuthService, RestaurantContextService } from '@menu/shared-api-client';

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

  readonly restaurant = this.restaurantCtx.restaurant;
  readonly calls = signal<any[]>([]);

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
    this.loadCalls();
  }

  loadCalls() {
    const r = this.restaurantCtx.restaurant();
    if (!r) {
      return;
    }
    this.api.listCalls(r.id).subscribe((calls) => this.calls.set(calls as any[]));
  }

  ackCall(id: string) {
    this.api.updateCallStatus(id, 'ACKNOWLEDGED').subscribe(() => this.loadCalls());
  }
}
