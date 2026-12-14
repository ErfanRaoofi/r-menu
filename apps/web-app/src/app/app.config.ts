import {
  ApplicationConfig,
  importProvidersFrom,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { AX_LOCALE_CONFIG, AX_LOCALE_PROFILE_PROVIDERS } from '@acorex/core/locale';
import {
  AX_TRANSLATION_CONFIG,
  AX_TRANSLATION_LOADER,
  translationConfig,
} from '@acorex/core/translation';
import { AXFormatModule } from '@acorex/core/format';
import { AXValidationModule } from '@acorex/core/validation';
import {
  AX_LOCALSTORAGE_SECRET_KEY,
  AXLocalStorageService,
} from '@acorex/core/storage';
import { AXPopupService } from '@acorex/components/popup';
import { ENVIRONMENT } from '@lc/environment';
import { environment } from '../environments/environment';
import { AppTranslationLoader, LocaleProfileProvider } from './app.loaders';
import { PublicInterceptor } from './public.interceptor';
import { appRoutes } from './app.routes';

import { AXDateTimeModule } from '@acorex/core/date-time';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(appRoutes),
    importProvidersFrom(
      AXValidationModule.forRoot(),
      AXFormatModule.forRoot(),
      AXDateTimeModule,
    ),
    provideHttpClient(withFetch(), withInterceptors([PublicInterceptor])),
    AXPopupService,
    { provide: ENVIRONMENT, useValue: environment },
    {
      provide: AX_LOCALE_PROFILE_PROVIDERS,
      useFactory: () => [new LocaleProfileProvider()],
    },
    {
      provide: AX_TRANSLATION_LOADER,
      useClass: AppTranslationLoader,
    },
    {
      provide: AX_LOCALE_CONFIG,
      useValue: {
        default: 'fa-IR',
      },
    },
    {
      provide: AX_TRANSLATION_CONFIG,
      useValue: translationConfig({
        preload: {
          langs: ['en-US', 'fa-IR'],
          scopes: ['acorex', 'document'],
        },
        defaults: {
          lang: 'fa-IR',
          scope: 'document',
        },
      }),
    },
    {
      provide: AXLocalStorageService,
    },
    {
      provide: AX_LOCALSTORAGE_SECRET_KEY,
      useValue: 'secretkey',
    },
  ],
};
