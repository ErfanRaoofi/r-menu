import { Component, input, output } from '@angular/core';
import { AXDecoratorModule } from '@acorex/components/decorators';
import { AXLoadingComponent } from '@acorex/components/loading';

@Component({
  selector: 'menu-guest-fact-card',
  standalone: true,
  imports: [AXDecoratorModule, AXLoadingComponent],
  templateUrl: './guest-fact-card.html',
  host: { class: 'block min-w-0' },
})
export class GuestFactCardComponent {
  readonly icon = input.required<string>();
  readonly label = input.required<string>();
  readonly title = input.required<string>();
  readonly color = input<'primary' | 'secondary'>('primary');
  readonly disabled = input(false);
  readonly loading = input(false);

  readonly pressed = output<void>();
}
