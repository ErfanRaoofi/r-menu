import { AXRippleDirective } from '@acorex/cdk/common';
import { AXDrawerDirectiveModule, AXDrawerItemDirective, AXDrawerMode } from '@acorex/cdk/drawer';
import { AXButtonComponent } from '@acorex/components/button';
import { AXDecoratorModule } from '@acorex/components/decorators';
import { AXDrawerComponent, AXDrawerModule } from '@acorex/components/drawer';
import { AXRailNavigationModule } from '@acorex/components/rail-navigation';
import { AXSideMenuModule } from '@acorex/components/side-menu';
import { Component, inject, signal, viewChild, ViewEncapsulation } from '@angular/core';
import { RouterModule } from '@angular/router';
import { RestaurantContextService } from '@menu/shared-api-client';

@Component({
  selector: 'menu-app-layout',
  imports: [
    AXDrawerDirectiveModule,
    AXRailNavigationModule,
    AXDecoratorModule,
    AXSideMenuModule,
    AXButtonComponent,
    AXRippleDirective,
    AXDrawerModule,
    RouterModule,
  ],
  templateUrl: './app-layout.html',
  styleUrl: './app-layout.css',
  encapsulation: ViewEncapsulation.None,
})
export class AppLayout {
  private readonly restaurantCtx = inject(RestaurantContextService);

  readonly restaurant = this.restaurantCtx.restaurant;

  axDrawerItem = viewChild<AXDrawerItemDirective>('drawer1');
  drawer = viewChild<AXDrawerComponent>('drawer1');

  protected options = signal({
    disabled: false,
    mode: 'push' as AXDrawerMode,
  });

  ngAfterViewInit(): void {
    setTimeout(() => {
      // console.log(this.axDrawerItem()?.show(), 'tese');
    }, 2000);
  }

  onCollapsedChange(event: boolean) {
    this.drawer()?.collapsed();
    console.log('collapsed changed', this.drawer());
  }
}
