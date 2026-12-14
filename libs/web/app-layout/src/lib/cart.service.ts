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
    this.linesSignal().reduce((sum, line) => sum + this.lineTotal(line), 0),
  );

  lineExtras(line: CartLine) {
    return (line.menuItem.optionGroups || [])
      .flatMap((group) => group.options)
      .filter((option) => line.optionIds.includes(option.id))
      .reduce((sum, option) => sum + option.priceDelta, 0);
  }

  lineUnitPrice(line: CartLine) {
    return line.menuItem.price + this.lineExtras(line);
  }

  lineTotal(line: CartLine) {
    return this.lineUnitPrice(line) * line.quantity;
  }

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
