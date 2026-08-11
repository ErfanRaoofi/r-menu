import { AXRippleDirective } from '@acorex/cdk/common';
import { AXDrawerDirectiveModule, AXDrawerItemDirective, AXDrawerMode } from '@acorex/cdk/drawer';
import { AXButtonComponent } from '@acorex/components/button';
import { AXDecoratorModule } from '@acorex/components/decorators';
import { AXDrawerComponent, AXDrawerModule } from '@acorex/components/drawer';
import { AXRailNavigationModule } from '@acorex/components/rail-navigation';
import { AXSelectBoxModule } from '@acorex/components/select-box';
import { AXSideMenuModule } from '@acorex/components/side-menu';
import { AXPlatform } from '@acorex/core/platform';
import { Component, inject, signal, viewChild, ViewEncapsulation } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AXLang, LanguageService, ThemeService } from '@lc/services';
import { RestaurantContextService } from '@menu/shared-api-client';

@Component({
  selector: 'menu-app-layout',
  imports: [
    FormsModule,
    AXDrawerDirectiveModule,
    AXRailNavigationModule,
    AXDecoratorModule,
    AXSideMenuModule,
    AXSelectBoxModule,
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
  protected readonly languageService = inject(LanguageService);
  private readonly themeService = inject(ThemeService);
  protected readonly platform = inject(AXPlatform);

  readonly restaurant = this.restaurantCtx.restaurant;

  axDrawerItem = viewChild<AXDrawerItemDirective>('drawer1');
  drawer = viewChild<AXDrawerComponent>('drawer1');

  protected options = signal({
    disabled: false,
    mode: 'push' as AXDrawerMode,
  });

  protected readonly languages: { id: AXLang; name: string }[] = [
    { id: 'fa', name: 'فارسی' },
    { id: 'en', name: 'English' },
    { id: 'ar', name: 'العربية' },
    { id: 'tr', name: 'Türkçe' },
    { id: 'ru', name: 'Русский' },
  ];

  protected readonly themes: { id: string; name: string }[] = [
    { id: 'one', name: 'تم ۱' },
    { id: 'two', name: 'تم ۲' },
    { id: 'three', name: 'تم ۳' },
  ];

  protected selectedLang: AXLang = this.languageService.getLangFromLocale(
    this.languageService.getLocale()
  );
  protected selectedTheme = this.themeService.getCurrentTheme();

  onLangChange(lang: AXLang) {
    if (!lang) {
      return;
    }
    this.selectedLang = lang;
    this.languageService.switchLang(lang);
  }

  onThemeChange(theme: string) {
    if (!theme) {
      return;
    }
    this.selectedTheme = theme;
    this.themeService.loadTheme(theme);
  }

  toggleThemeMode() {
    if (this.platform.isDark()) {
      this.platform.switchLightMode();
    } else {
      this.platform.switchDarkMode();
    }
  }

  onCollapsedChange(event: boolean) {
    this.drawer()?.collapsed();
  }
}
