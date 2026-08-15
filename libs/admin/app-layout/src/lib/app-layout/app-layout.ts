import { AXRippleDirective } from '@acorex/cdk/common';
import { AXDrawerDirectiveModule, AXDrawerItemDirective, AXDrawerMode } from '@acorex/cdk/drawer';
import { AXButtonComponent } from '@acorex/components/button';
import { AXDecoratorModule } from '@acorex/components/decorators';
import { AXDrawerComponent, AXDrawerModule } from '@acorex/components/drawer';
import { AXRailNavigationModule } from '@acorex/components/rail-navigation';
import { AXSelectBoxModule } from '@acorex/components/select-box';
import { AXSideMenuModule } from '@acorex/components/side-menu';
import { AXPlatform } from '@acorex/core/platform';
import {
  Component,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AXLang, LanguageService, ThemeService } from '@lc/services';
import {
  AdminNavMenuService,
  AuthService,
  RestaurantContextService,
} from '@menu/shared-api-client';
import { Role } from '@menu/shared-domain';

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
export class AppLayout implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly restaurantCtx = inject(RestaurantContextService);
  private readonly navMenus = inject(AdminNavMenuService);
  private readonly router = inject(Router);
  protected readonly languageService = inject(LanguageService);
  private readonly themeService = inject(ThemeService);
  protected readonly platform = inject(AXPlatform);

  readonly restaurant = this.restaurantCtx.restaurant;
  readonly user = this.auth.user;
  readonly navItems = this.navMenus.items;

  /** Role label for the active organization (or super-admin). */
  readonly activeRoleLabel = computed(() => {
    const user = this.user();
    if (!user?.roles?.length) {
      return 'بدون نقش';
    }

    if (user.roles.some((r) => r.role === Role.SUPER_ADMIN)) {
      return this.roleLabel(Role.SUPER_ADMIN);
    }

    const restaurantId = this.restaurant()?.id;
    if (restaurantId) {
      const forOrg = user.roles.find((r) => r.restaurantId === restaurantId);
      if (forOrg) {
        return this.roleLabel(forOrg.role);
      }
    }

    return this.roleLabel(user.roles[0].role);
  });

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

  ngOnInit() {
    this.navMenus.load().subscribe();
  }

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

  switchOrganization() {
    this.restaurantCtx.clearRestaurant();
    this.navMenus.clear();
    void this.router.navigateByUrl('/select-restaurant');
  }

  logout() {
    this.navMenus.clear();
    this.auth.logout();
  }

  onCollapsedChange(event: boolean) {
    this.drawer()?.collapsed();
  }

  private roleLabel(role: string) {
    switch (role) {
      case Role.SUPER_ADMIN:
        return 'سوپرادمین';
      case Role.RESTAURANT_ADMIN:
        return 'مدیر رستوران';
      case Role.STAFF:
        return 'کارمند';
      default:
        return role;
    }
  }
}
