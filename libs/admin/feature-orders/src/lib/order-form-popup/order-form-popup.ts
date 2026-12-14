import {
  afterNextRender,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AXAlertComponent } from '@acorex/components/alert';
import { AXButtonComponent } from '@acorex/components/button';
import { AXDecoratorModule } from '@acorex/components/decorators';
import { AXFormComponent, AXFormModule } from '@acorex/components/form';
import { AXLabelModule } from '@acorex/components/label';
import { AXBasePageComponent } from '@acorex/components/page';
import { AXSelectBoxModule } from '@acorex/components/select-box';
import { AXSkeletonComponent } from '@acorex/components/skeleton';
import { AXTextBoxModule } from '@acorex/components/text-box';
import { MenuApiClient } from '@menu/shared-api-client';
import type { OrderDto, RestaurantDto, TableDto } from '@menu/shared-domain';
import type {
  OrderFormLine,
  OrderFormMenuItem,
  OrderFormPopupData,
  OrderFormPopupResult,
} from './order-form-popup.types';

@Component({
  selector: 'menu-order-form-popup',
  standalone: true,
  imports: [
    FormsModule,
    AXDecoratorModule,
    AXAlertComponent,
    AXButtonComponent,
    AXFormModule,
    AXLabelModule,
    AXSelectBoxModule,
    AXTextBoxModule,
    AXSkeletonComponent,
  ],
  templateUrl: './order-form-popup.html',
  host: { class: 'block' },
})
export class OrderFormPopupComponent
  extends AXBasePageComponent
  implements OrderFormPopupData
{
  private readonly api = inject(MenuApiClient);

  restaurant!: RestaurantDto;
  order?: OrderDto;

  formRef = viewChild<AXFormComponent>('formRef');

  fulfillment: 'table' | 'takeaway' = 'table';
  selectedTableCode: string | null = null;
  note = '';

  readonly ready = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly tables = signal<TableDto[]>([]);
  readonly menuItems = signal<OrderFormMenuItem[]>([]);
  readonly lines = signal<OrderFormLine[]>([]);

  readonly total = computed(() =>
    this.lines().reduce((sum, line) => sum + line.price * line.quantity, 0),
  );

  get isEdit() {
    return !!this.order?.id;
  }

  readonly fulfillmentOptions = [
    { id: 'table' as const, name: 'حضوری (میز)' },
    { id: 'takeaway' as const, name: 'بیرون‌بر' },
  ];

  readonly tableOptions = computed(() =>
    this.tables().map((table) => ({
      id: table.code,
      name:
        table.label && table.label !== table.code
          ? `${table.label} (${table.code})`
          : table.code,
    })),
  );

  constructor() {
    super();
    afterNextRender(() => this.loadData());
  }

  private applyOrderPrefill(order: OrderDto, menuItems: OrderFormMenuItem[]) {
    const tableCode = order.table?.code ?? null;
    this.fulfillment = tableCode ? 'table' : 'takeaway';
    this.selectedTableCode = tableCode;
    this.note = order.note || '';

    const priceById = new Map(menuItems.map((item) => [item.id, item.price]));
    const nameById = new Map(menuItems.map((item) => [item.id, item.name]));

    this.lines.set(
      order.items.map((item) => {
        const name =
          nameById.get(item.menuItemId) ||
          item.menuItem?.translations?.find((t) => t.locale === 'fa-IR')?.name ||
          item.menuItem?.translations?.[0]?.name ||
          'آیتم';
        return {
          menuItemId: item.menuItemId,
          name,
          price: priceById.has(item.menuItemId)
            ? priceById.get(item.menuItemId)!
            : Number(item.unitPrice) || 0,
          quantity: item.quantity,
        };
      }),
    );
  }

  private loadData() {
    if (!this.restaurant?.id) {
      this.error.set('رستوران مشخص نیست.');
      this.ready.set(true);
      return;
    }

    let pending = 2;
    const done = () => {
      pending -= 1;
      if (pending <= 0) {
        if (this.order) {
          this.applyOrderPrefill(this.order, this.menuItems());
        }
        this.ready.set(true);
      }
    };

    this.api.listTables(this.restaurant.id).subscribe({
      next: (tables) => {
        this.tables.set(tables.filter((t) => t.isActive !== false));
        done();
      },
      error: () => {
        this.error.set('بارگذاری میزها ناموفق بود.');
        done();
      },
    });

    this.api.listItems(this.restaurant.id).subscribe({
      next: (items) => {
        const mapped = (items as OrderFormMenuItem[])
          .filter((item) => item.isAvailable !== false)
          .map((item) => ({
            ...item,
            name:
              item.translations?.find((t) => t.locale === 'fa-IR')?.name ||
              item.translations?.[0]?.name ||
              item.name ||
              'آیتم',
            price: Number(item.price) || 0,
          }));
        this.menuItems.set(mapped);
        done();
      },
      error: () => {
        this.error.set('بارگذاری آیتم‌های منو ناموفق بود.');
        done();
      },
    });
  }

  onFulfillmentChange(value: 'table' | 'takeaway' | null) {
    this.fulfillment = value === 'takeaway' ? 'takeaway' : 'table';
    if (this.fulfillment === 'takeaway') {
      this.selectedTableCode = null;
    }
  }

  qtyOf(menuItemId: string) {
    return this.lines().find((line) => line.menuItemId === menuItemId)?.quantity || 0;
  }

  addItem(item: OrderFormMenuItem) {
    this.lines.update((lines) => {
      const existing = lines.find((line) => line.menuItemId === item.id);
      if (existing) {
        return lines.map((line) =>
          line.menuItemId === item.id
            ? { ...line, quantity: line.quantity + 1 }
            : line,
        );
      }
      return [
        ...lines,
        {
          menuItemId: item.id,
          name: item.name,
          price: item.price,
          quantity: 1,
        },
      ];
    });
  }

  removeItem(menuItemId: string) {
    this.lines.update((lines) =>
      lines
        .map((line) =>
          line.menuItemId === menuItemId
            ? { ...line, quantity: line.quantity - 1 }
            : line,
        )
        .filter((line) => line.quantity > 0),
    );
  }

  formatPrice(value: number) {
    return `${Math.round(value).toLocaleString('fa-IR')} ریال`;
  }

  cancel() {
    this.close({ saved: false } satisfies OrderFormPopupResult);
  }

  handleSubmit() {
    this.formRef()
      ?.validate()
      .then((valid) => {
        if (valid.result) {
          this.saveOrder();
        }
      });
  }

  private saveOrder() {
    if (this.saving()) {
      return;
    }
    if (!this.lines().length) {
      this.error.set('حداقل یک آیتم به سفارش اضافه کنید.');
      return;
    }
    if (this.fulfillment === 'table' && !this.tableOptions().length) {
      this.error.set(
        'میز فعالی نیست. نوع سفارش را بیرون‌بر بگذارید یا از بخش میزها میز بسازید.',
      );
      return;
    }

    const items = this.lines().map((line) => ({
      menuItemId: line.menuItemId,
      quantity: line.quantity,
    }));
    const note = this.note.trim() || null;
    const tableCode =
      this.fulfillment === 'table' ? this.selectedTableCode : null;

    this.saving.set(true);
    this.error.set(null);

    if (this.order?.id) {
      this.api
        .updateOrder(this.order.id, {
          tableCode,
          note,
          items,
        })
        .subscribe({
          next: (order) => {
            this.saving.set(false);
            this.close({
              saved: true,
              orderId: order.id,
            } satisfies OrderFormPopupResult);
          },
          error: () => {
            this.saving.set(false);
            this.error.set('ویرایش سفارش ناموفق بود.');
          },
        });
      return;
    }

    if (!this.restaurant.slug) {
      this.saving.set(false);
      this.error.set('اسلاگ رستوران مشخص نیست.');
      return;
    }

    this.api
      .createOrder({
        restaurantSlug: this.restaurant.slug,
        ...(tableCode ? { tableCode } : {}),
        note: note || undefined,
        items,
      })
      .subscribe({
        next: (order) => {
          this.saving.set(false);
          this.close({
            saved: true,
            orderId: order.id,
          } satisfies OrderFormPopupResult);
        },
        error: () => {
          this.saving.set(false);
          this.error.set('ثبت سفارش ناموفق بود.');
        },
      });
  }
}
