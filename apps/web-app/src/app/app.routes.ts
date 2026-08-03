import { Route } from '@angular/router';

export const appRoutes: Route[] = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'r/demo-cafe',
  },
  {
    path: 'r/:slug',
    loadComponent: () =>
      import('./pages/menu-page').then((m) => m.MenuPageComponent),
  },
  {
    path: 'r/:slug/table/:tableCode',
    loadComponent: () =>
      import('./pages/menu-page').then((m) => m.MenuPageComponent),
  },
  {
    path: 'order/:id',
    loadComponent: () =>
      import('./pages/order-status-page').then(
        (m) => m.OrderStatusPageComponent,
      ),
  },
];
