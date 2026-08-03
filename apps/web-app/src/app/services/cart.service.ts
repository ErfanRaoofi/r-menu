import { Injectable, computed, signal } from '@angular/core';
import type { MenuItemDto } from '@menu/shared-domain';

export interface CartLine {
  menuItem: MenuItemDto;
  quantity: number;
  optionIds: string[];
  note?: string;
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
      const optionsPrice = line.menuItem.optionGroups
        .flatMap((g) => g.options)
        .filter((o) => line.optionIds.includes(o.id))
        .reduce((s, o) => s + o.priceDelta, 0);
      return sum + (line.menuItem.price + optionsPrice) * line.quantity;
    }, 0),
  );

  add(menuItem: MenuItemDto, optionIds: string[] = [], quantity = 1) {
    this.linesSignal.update((lines) => {
      const existing = lines.find(
        (l) =>
          l.menuItem.id === menuItem.id &&
          JSON.stringify(l.optionIds) === JSON.stringify(optionIds),
      );
      if (existing) {
        return lines.map((l) =>
          l === existing ? { ...l, quantity: l.quantity + quantity } : l,
        );
      }
      return [...lines, { menuItem, quantity, optionIds }];
    });
  }

  clear() {
    this.linesSignal.set([]);
  }
}
