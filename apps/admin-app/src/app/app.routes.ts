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
    path: 'register',
    component: AuthLayout,
    children: [
      {
        path: '',
        loadComponent: () =>
          import('@menu/admin-feature-login').then(
            (m) => m.RegisterPageComponent,
          ),
      },
    ],
  },
  {
    path: 'forgot-password',
    component: AuthLayout,
    children: [
      {
        path: '',
        loadComponent: () =>
          import('@menu/admin-feature-login').then(
            (m) => m.ForgotPasswordPageComponent,
          ),
      },
    ],
  },
  {
    path: 'reset-password',
    component: AuthLayout,
    children: [
      {
        path: '',
        loadComponent: () =>
          import('@menu/admin-feature-login').then(
            (m) => m.ResetPasswordPageComponent,
          ),
      },
    ],
  },
  {
    path: 'select-restaurant',
    component: AuthLayout,
    children: [
      {
        path: '',
        loadComponent: () =>
          import('@menu/admin-feature-login').then(
            (m) => m.SelectRestaurantPageComponent,
          ),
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
        redirectTo: 'dashboard',
      },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('@menu/admin-feature-dashboard').then(
            (m) => m.DashboardPageComponent,
          ),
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
        path: 'users',
        loadComponent: () =>
          import('@menu/admin-feature-users').then((m) => m.UsersPageComponent),
      },
      {
        path: 'nav-menus',
        loadComponent: () =>
          import('@menu/admin-feature-nav-menus').then(
            (m) => m.NavMenusPageComponent,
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
      {
        path: 'tables',
        loadComponent: () =>
          import('@menu/admin-feature-tables').then((m) => m.TablesPageComponent),
      },
    ],
  },
];
