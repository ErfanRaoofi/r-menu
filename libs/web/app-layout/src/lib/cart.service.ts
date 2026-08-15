import { Injectable, computed, signal } from '@angular/core';
import type { MenuItemDto } from '@menu/shared-domain';

export interface CartLine {
  key: string;
  menuItem: MenuItemDto;
  quantity: number;
  optionIds: string[];
  note?: string;
}

function lineKey(menuItemId: string, optionIds: string[]) {
  return `${menuItemId}::${[...optionIds].sort().join(',')}`;
}

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly linesSignal = signal<CartLine[]>([]);

  readonly lines = this.linesSignal.asReadonly();
  readonly count = computed(() =>
    this.linesSignal().reduce((sum, line) => sum + line.quantity, 0),
  );
  readonly total = computed(() =>
    this.linesSignal().reduce((sum, line) => {
      const optionsPrice = (line.menuItem.optionGroups || [])
        .flatMap((g) => g.options)
        .filter((o) => line.optionIds.includes(o.id))
        .reduce((s, o) => s + o.priceDelta, 0);
      return sum + (line.menuItem.price + optionsPrice) * line.quantity;
    }, 0),
  );

  add(menuItem: MenuItemDto, optionIds: string[] = [], quantity = 1) {
    const key = lineKey(menuItem.id, optionIds);
    this.linesSignal.update((lines) => {
      const existing = lines.find((l) => l.key === key);
      if (existing) {
        return lines.map((l) =>
          l.key === key ? { ...l, quantity: l.quantity + quantity } : l,
        );
      }
      return [...lines, { key, menuItem, quantity, optionIds }];
    });
  }

  setQuantity(key: string, quantity: number) {
    if (quantity <= 0) {
      this.remove(key);
      return;
    }
    this.linesSignal.update((lines) =>
      lines.map((l) => (l.key === key ? { ...l, quantity } : l)),
    );
  }

  increment(key: string) {
    this.linesSignal.update((lines) =>
      lines.map((l) =>
        l.key === key ? { ...l, quantity: l.quantity + 1 } : l,
      ),
    );
  }

  decrement(key: string) {
    this.linesSignal.update((lines) =>
      lines
        .map((l) =>
          l.key === key ? { ...l, quantity: l.quantity - 1 } : l,
        )
        .filter((l) => l.quantity > 0),
    );
  }

  remove(key: string) {
    this.linesSignal.update((lines) => lines.filter((l) => l.key !== key));
  }

  quantityForItem(menuItemId: string): number {
    return this.linesSignal()
      .filter((l) => l.menuItem.id === menuItemId)
      .reduce((sum, l) => sum + l.quantity, 0);
  }

  clear() {
    this.linesSignal.set([]);
  }
}
