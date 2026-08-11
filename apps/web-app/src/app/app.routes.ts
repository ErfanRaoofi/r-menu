import { Route } from '@angular/router';
import { WebAppLayout } from '@menu/web-app-layout';

export const appRoutes: Route[] = [
  {
    path: '',
    component: WebAppLayout,
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'r/demo-cafe',
      },
      {
        path: 'r/:slug',
        loadComponent: () =>
          import('@menu/web-feature-menu').then((m) => m.MenuPageComponent),
      },
      {
        path: 'r/:slug/table/:tableCode',
        loadComponent: () =>
          import('@menu/web-feature-menu').then((m) => m.MenuPageComponent),
      },
      {
        path: 'order/:id',
        loadComponent: () =>
          import('@menu/web-feature-order-status').then(
            (m) => m.OrderStatusPageComponent,
          ),
      },
    ],
  },
];
