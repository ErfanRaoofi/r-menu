import { AXLocaleService } from '@acorex/core/locale';
import { AXPlatform } from '@acorex/core/platform';
import { AXLocalStorageService } from '@acorex/core/storage';

import { HttpClient } from '@angular/common/http';
import { DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { FontService } from './font-service';

export type AXLang = 'en' | 'fa' | 'ar' | 'pa' | 'tr' | 'ru';
export type AXLangLocale = 'en-US' | 'fa-IR' | 'fa-AF' | 'ar-AE' | 'tr-TR' | 'ru-RU';

@Injectable({
  providedIn: 'root',
})
export class LanguageService {
  router = inject(Router);
  fontService = inject(FontService);

  http = inject(HttpClient);
  document = inject(DOCUMENT);
  platform = inject(AXPlatform);
  localeService = inject(AXLocaleService);
  localStorage = inject(AXLocalStorageService);

  locale$ = new BehaviorSubject<AXLangLocale>(this.getLocale());

  direction = signal<'ltr' | 'rtl'>(this.getLocale() === 'fa-IR' ? 'rtl' : 'ltr');

  private appliedLang: AXLang | null = null;

  init() {
    this.switchLang(this.getLangFromLocale(this.getLocale()));
  }

  getLocale(): AXLangLocale {
    const locale = this.getLocaleFromLocalStorage();
    if (locale) {
      return locale;
    }
    return 'fa-IR';
  }

  switchLang(lang: AXLang) {
    let resolved: AXLang = lang;
    let newLocale: AXLangLocale;

    switch (lang) {
      case 'fa':
        newLocale = 'fa-IR';
        break;
      case 'pa':
        newLocale = 'fa-AF';
        break;
      case 'ar':
        newLocale = 'ar-AE';
        break;
      case 'tr':
        newLocale = 'tr-TR';
        break;
      case 'ru':
        newLocale = 'ru-RU';
        break;
      case 'en':
        newLocale = 'en-US';
        break;
      default:
        resolved = 'en';
        newLocale = 'en-US';
        break;
    }

    // Avoid re-applying dir/font/locale on every accidental select emit / remount.
    if (this.appliedLang === resolved) {
      this.fontService.applyForLang(resolved);
      return;
    }
    this.appliedLang = resolved;

    const isRtl =
      resolved === 'fa' || resolved === 'pa' || resolved === 'ar';
    this.document.documentElement.setAttribute('lang', resolved);
    this.document.documentElement.setAttribute('dir', isRtl ? 'rtl' : 'ltr');
    this.direction.set(isRtl ? 'rtl' : 'ltr');
    this.localStorage.set('AX_LANG', newLocale);

    this.fontService.applyForLang(resolved);
    this.locale$.next(newLocale);
    this.localeService.setProfile(newLocale);
  }

  getLocaleFromLocalStorage(): AXLangLocale | null {
    const locale = this.localStorage.get<AXLangLocale>('AX_LANG');
    if (locale) {
      return locale;
    }
    return null;
  }

  getLangFromLocale(locale: AXLangLocale): AXLang {
    switch (locale) {
      case 'en-US':
        return 'en';
      case 'fa-IR':
        return 'fa';
      case 'fa-AF':
        return 'pa';
      case 'ar-AE':
        return 'ar';
      case 'tr-TR':
        return 'tr';
      case 'ru-RU':
        return 'ru';
      default:
        return 'fa';
    }
  }

  getLocaleFromLang(lang: AXLang): AXLangLocale {
    switch (lang) {
      case 'en':
        return 'en-US';
      case 'fa':
        return 'fa-IR';
      case 'pa':
        return 'fa-AF';
      case 'ar':
        return 'ar-AE';
      case 'tr':
        return 'tr-TR';
      case 'ru':
        return 'ru-RU';
      default:
        return 'fa-IR';
    }
  }
}
