import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import {
  provideClientHydration,
  withEventReplay,
} from '@angular/platform-browser';
import { provideMenuUi } from '@menu/ui-acorex-setup';
import { ENVIRONMENT } from '@lc/environment';
import { appRoutes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideClientHydration(withEventReplay()),
    provideBrowserGlobalErrorListeners(),
    provideRouter(appRoutes),
    ...provideMenuUi(),
    {
      provide: ENVIRONMENT,
      useValue: {
        apiURL: '/api/v1',
        authURL: '/api/v1/auth',
        production: false,
      },
    },
  ],
};
