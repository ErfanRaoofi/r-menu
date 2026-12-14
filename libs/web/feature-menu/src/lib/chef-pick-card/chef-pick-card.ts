import { Component, input, output } from '@angular/core';
import { AXChipsComponent } from '@acorex/components/chips';

@Component({
  selector: 'menu-chef-pick-card',
  standalone: true,
  imports: [AXChipsComponent],
  templateUrl: './chef-pick-card.html',
  host: { class: 'block min-w-0 h-full' },
})
export class ChefPickCardComponent {
  readonly name = input.required<string>();
  readonly price = input.required<string>();
  readonly imageUrl = input<string | null>(null);
  readonly description = input<string | null>(null);
  readonly badge = input<string | null>(null);
  readonly qty = input(0);
  readonly compact = input(false);

  readonly opened = output<void>();
  readonly added = output<Event>();
  readonly removed = output<Event>();
}
