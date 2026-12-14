import { AXLocaleProfileProvider, AXLocaleProfileProviderResult } from '@acorex/core/locale';
import { AXTranslation, AXTranslationLoader, AXTranslationLoaderOptions } from '@acorex/core/translation';
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { first, Observable } from 'rxjs';

@Injectable()
export class AppTranslationLoader implements AXTranslationLoader {
  private http = inject(HttpClient);

  load(options: AXTranslationLoaderOptions): Observable<AXTranslation> {
    // The i18n folder is located in the public project folder.
    const httpRequest = this.http.get<AXTranslation>(`assets/i18n/${options.lang}/${options.scope}.json`).pipe(first());
    return httpRequest;
  }
}

export class LocaleProfileProvider implements AXLocaleProfileProvider {
  async provide(): Promise<AXLocaleProfileProviderResult> {
    return {
      'fa-IR': () => import('@acorex/core/locale').then((m) => m.AXIRLocaleProfile),
      'en-US': () => import('@acorex/core/locale').then((m) => m.AXUSLocaleProfile),
      // 'fa-IR': () => import('@lc/services').then((m) => m.AXIRLocaleProfile),
      'ar-AE': () => import('@lc/services').then((m) => m.AXAELocaleProfile),
      'fa-AF': () => import('@lc/services').then((m) => m.AXAFGregorianLocaleProfile),
      'tr-TR': () => import('@lc/services').then((m) => m.AXTRLocaleProfile),
      'ru-RU': () => import('@lc/services').then((m) => m.AXRULocaleProfile),
    };
  }
}
