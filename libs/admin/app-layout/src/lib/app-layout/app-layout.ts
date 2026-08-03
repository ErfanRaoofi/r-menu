import { AXButtonComponent } from '@acorex/components/button';
import { AXDecoratorModule } from '@acorex/components/decorators';
import { AXDrawerComponent, AXDrawerModule } from '@acorex/components/drawer';
import { Component, signal, viewChild, ViewEncapsulation } from '@angular/core';
import { RouterModule } from '@angular/router';
import { AXSideMenuModule } from '@acorex/components/side-menu';
import { AXRailNavigationModule } from '@acorex/components/rail-navigation';




import { AXRippleDirective } from '@acorex/cdk/common';
import { AXDrawerDirectiveModule, AXDrawerItemDirective, AXDrawerMode } from '@acorex/cdk/drawer';
@Component({
  selector: 'menu-app-layout',
  imports: [AXDrawerDirectiveModule,AXRailNavigationModule, AXDecoratorModule,AXSideMenuModule, AXButtonComponent, AXRippleDirective,  AXDrawerModule, RouterModule],
  templateUrl: './app-layout.html',
  styleUrl: './app-layout.css',
  encapsulation: ViewEncapsulation.None,
})
export class AppLayout {
  axDrawerItem = viewChild<AXDrawerItemDirective>('drawer1');

  ngAfterViewInit(): void {
    setTimeout(() => {
      
      // console.log(this.axDrawerItem()?.show(), 'tese');
    }, 2000);
    
  }

  drawer = viewChild<AXDrawerComponent>('drawer1');

  onCollapsedChange(event: boolean) {
    // this.axDrawerItem()?.collapsed.set(true);
    this.drawer()?.collapsed();
    console.log('collapsed changed', this.drawer());
  }
  // protected tableDesignTokensData = signal(designTokens);

  protected options = signal({
    disabled: false,
    mode: 'push' as AXDrawerMode,
  });
}
