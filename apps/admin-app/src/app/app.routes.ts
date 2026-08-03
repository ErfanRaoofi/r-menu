import { Route } from '@angular/router';
import { AuthLayout } from '@menu/auth-layout';
import { AppLayout } from '@menu/app-layout';

export const appRoutes: Route[] = [
  {
    path: 'login',
    component: AuthLayout,
    children: [
      {
        path: '',
        loadComponent: () =>
          import('@menu/admin-feature-login').then((m) => m.LoginPageComponent),
      },
    ],
  },
  {
    path: '',
    component: AppLayout,
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'menu',
      },
      {
        path: 'menu',
        loadComponent: () =>
          import('@menu/admin-feature-menu').then((m) => m.MenuPageComponent),
      },
      {
        path: 'restaurants',
        loadComponent: () =>
          import('@menu/admin-feature-restaurants').then(
            (m) => m.RestaurantsPageComponent,
          ),
      },
      {
        path: 'categories',
        loadComponent: () =>
          import('@menu/admin-feature-categories').then(
            (m) => m.CategoriesPageComponent,
          ),
      },
      {
        path: 'orders',
        loadComponent: () =>
          import('@menu/admin-feature-orders').then((m) => m.OrdersPageComponent),
      },
      {
        path: 'calls',
        loadComponent: () =>
          import('@menu/admin-feature-calls').then((m) => m.CallsPageComponent),
      },
    ],
  },
];
