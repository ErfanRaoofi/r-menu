import {
  Component,
  effect,
  input,
  output,
  untracked,
  viewChild,
} from '@angular/core';
import { AXDecoratorModule } from '@acorex/components/decorators';
import {
  AXStepWizardComponent,
  AXStepWizardModule,
  type AXStepWizardState,
} from '@acorex/components/step-wizard';
import { OrderStatus } from '@menu/shared-domain';

const STATUS_FLOW = [
  OrderStatus.SUBMITTED,
  OrderStatus.PREPARING,
  OrderStatus.READY,
  OrderStatus.SERVED,
] as const;

export type OrderFlowStatus = (typeof STATUS_FLOW)[number];

@Component({
  selector: 'menu-order-status-wizard',
  standalone: true,
  imports: [AXStepWizardModule, AXDecoratorModule],
  templateUrl: './order-status-wizard.html',
  host: {
    class: 'block w-full',
    '[class.is-disabled]': 'disabled()',
  },
  styles: [
    /* changeStep=false sets pointer-events:none; re-enable for our click handlers */
    `
      :host ::ng-deep ax-step-wizard-item {
        pointer-events: auto !important;
        cursor: pointer;
      }
      :host.is-disabled ::ng-deep ax-step-wizard-item {
        pointer-events: none !important;
        cursor: default;
      }

      /* Completed (passed) steps: success color + keep FA check visible */
      :host ::ng-deep ax-step-wizard-item.ax-state-passed .ax-step-wizard-item-icon {
        background-color: rgb(var(--ax-sys-color-success-surface)) !important;
        color: rgb(var(--ax-sys-color-on-success-surface)) !important;
      }
      :host ::ng-deep ax-step-wizard-item.ax-state-passed .ax-step-wizard-item-icon ax-icon {
        display: flex !important;
        color: rgb(var(--ax-sys-color-on-success-surface)) !important;
      }
      :host ::ng-deep ax-step-wizard-item.ax-state-passed .ax-step-wizard-item-icon-container::before,
      :host ::ng-deep ax-step-wizard-item.ax-state-passed .ax-step-wizard-item-icon-container::after {
        background-color: rgb(var(--ax-sys-color-success-surface)) !important;
      }
      :host ::ng-deep ax-step-wizard-item.ax-state-passed .ax-step-wizard-item-title p {
        color: rgb(var(--ax-sys-color-success-surface)) !important;
      }
    `,
  ],
})
export class OrderStatusWizardComponent {
  private readonly wizard = viewChild<AXStepWizardComponent>('wizard');

  readonly status = input.required<string>();
  /** Blocks interaction while status update is in flight. */
  readonly disabled = input(false);
  /** Step that should show the built-in pending/loading spinner. */
  readonly loadingStatus = input<OrderFlowStatus | null>(null);
  readonly statusSelect = output<OrderFlowStatus>();

  readonly flow = STATUS_FLOW;

  constructor() {
    effect(() => {
      const status = this.status();
      const loading = this.loadingStatus();
      const wizard = this.wizard();
      if (!wizard) {
        return;
      }
      const targetStatus = loading ?? (status as OrderFlowStatus);
      const target = Math.max(0, STATUS_FLOW.indexOf(targetStatus));
      const current = untracked(() => wizard.activeStepIndex());
      if (current !== target) {
        wizard.goStep(target + 1);
      }
    });
  }

  labelOf(status: OrderFlowStatus) {
    switch (status) {
      case OrderStatus.SUBMITTED:
        return 'ثبت شده';
      case OrderStatus.PREPARING:
        return 'آماده‌سازی';
      case OrderStatus.READY:
        return 'آماده';
      case OrderStatus.SERVED:
        return 'سرو شده';
    }
  }

  isCompleted(status: OrderFlowStatus) {
    const current = STATUS_FLOW.indexOf(this.status() as OrderFlowStatus);
    const index = STATUS_FLOW.indexOf(status);
    if (current < 0) {
      return false;
    }
    if (index < current) {
      return true;
    }
    const loading = this.loadingStatus();
    const loadingIndex = loading ? STATUS_FLOW.indexOf(loading) : -1;
    return loadingIndex > current && index >= current && index < loadingIndex;
  }

  iconOf(status: OrderFlowStatus) {
    if (this.isCompleted(status)) {
      return 'fa fa-check';
    }
    switch (status) {
      case OrderStatus.SUBMITTED:
        return 'fa fa-receipt';
      case OrderStatus.PREPARING:
        return 'fa fa-fire';
      case OrderStatus.READY:
        return 'fa fa-bell';
      case OrderStatus.SERVED:
        return 'fa fa-utensils';
    }
  }

  /** Only use pending for loading; avoid success (hides FA icons, Acorex check font missing). */
  stateOf(status: OrderFlowStatus): AXStepWizardState {
    return this.loadingStatus() === status ? 'pending' : 'clear';
  }

  isItemDisabled(status: OrderFlowStatus) {
    if (this.disabled()) {
      return true;
    }
    const current = STATUS_FLOW.indexOf(this.status() as OrderFlowStatus);
    const index = STATUS_FLOW.indexOf(status);
    return current < 0 || index <= current;
  }

  onItemClick(index: number) {
    if (this.disabled()) {
      return;
    }
    const current = Math.max(
      0,
      STATUS_FLOW.indexOf(this.status() as OrderFlowStatus),
    );
    if (index <= current) {
      return;
    }

    this.statusSelect.emit(STATUS_FLOW[index]);
  }
}
