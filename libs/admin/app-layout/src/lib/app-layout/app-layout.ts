import { AXRippleDirective } from '@acorex/cdk/common';
import { AXDrawerDirectiveModule } from '@acorex/cdk/drawer';
import { AXBadgeComponent } from '@acorex/components/badge';
import { AXButtonComponent } from '@acorex/components/button';
import { AXDecoratorModule } from '@acorex/components/decorators';
import { AXDrawerModule } from '@acorex/components/drawer';
import { AXLoadingComponent } from '@acorex/components/loading';
import { AXSelectBoxModule } from '@acorex/components/select-box';
import {
  AXSideMenuComponent,
  AXSideMenuItemComponent,
} from '@acorex/components/side-menu';
import { AXPlatform } from '@acorex/core/platform';
import {
  Component,
  OnInit,
  computed,
  inject,
  ViewEncapsulation,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterModule } from '@angular/router';
import { AXLang, LanguageService, ThemeService } from '@lc/services';
import {
  AdminNavMenuService,
  AuthService,
  RestaurantContextService,
} from '@menu/shared-api-client';
import { Role } from '@menu/shared-domain';
import { filter, map, startWith } from 'rxjs';
import { AdminRealtimeService } from '../admin-realtime.service';

@Component({
  selector: 'menu-app-layout',
  imports: [
    FormsModule,
    AXDrawerDirectiveModule,
    AXSelectBoxModule,
    AXRippleDirective,
    AXDrawerModule,
    AXSideMenuComponent,
    AXSideMenuItemComponent,
    AXDecoratorModule,
    AXBadgeComponent,
    AXButtonComponent,
    AXLoadingComponent,
    RouterModule,
  ],
  templateUrl: './app-layout.html',
  styleUrl: './app-layout.css',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'block h-full w-full' },
})
export class AppLayout implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly restaurantCtx = inject(RestaurantContextService);
  private readonly navMenus = inject(AdminNavMenuService);
  private readonly router = inject(Router);
  protected readonly languageService = inject(LanguageService);
  private readonly themeService = inject(ThemeService);
  protected readonly platform = inject(AXPlatform);
  protected readonly realtime = inject(AdminRealtimeService);

  readonly restaurant = this.restaurantCtx.restaurant;
  readonly user = this.auth.user;
  readonly navItems = this.navMenus.items;

  readonly sidebarItems = computed(() => {
    const items = this.navItems();
    const hasHome = items.some(
      (item) => item.route === '/dashboard' || item.key === 'dashboard',
    );
    if (hasHome) {
      return items;
    }
    return [
      {
        id: 'dashboard-home',
        key: 'dashboard',
        title: 'خانه',
        route: '/dashboard',
        icon: 'fa-regular fa-house',
        sortOrder: 0,
        isActive: true,
        roles: [],
      },
      ...items,
    ];
  });

  readonly userInitials = computed(() => {
    const parts = (this.user()?.fullName || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (!parts.length) {
      return 'خ';
    }
    return parts
      .slice(0, 2)
      .map((part) => part[0])
      .join('');
  });

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  readonly pageTitle = computed(() => {
    const url = this.currentUrl().split('?')[0];
    const match = this.sidebarItems().find(
      (item) => item.route === url || url.startsWith(`${item.route}/`),
    );
    return match?.title || 'خانه';
  });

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
    this.languageService.getLocale(),
  );
  protected selectedTheme = this.themeService.getCurrentTheme();

  ngOnInit() {
    this.navMenus.load().subscribe();
  }

  badgeFor(route: string): number {
    if (route === '/orders') {
      return this.realtime.newOrdersCount();
    }
    if (route === '/calls') {
      return this.realtime.pendingCallsCount();
    }
    return 0;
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

  logoUrl(url?: string | null) {
    if (!url) {
      return null;
    }
    if (url.startsWith('/uploads/')) {
      return `/api/v1/uploads/file/${url.slice('/uploads/'.length)}`;
    }
    return url;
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
