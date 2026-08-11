import { DOCUMENT, inject, Injectable } from '@angular/core';

export type AppFontLang = 'en' | 'fa' | 'ar' | 'pa' | 'tr' | 'ru';
type FontPack = 'vazir' | 'inter' | 'noto' | 'baloo';

@Injectable({
  providedIn: 'root',
})
export class FontService {
  private readonly document = inject(DOCUMENT);
  private readonly loaded = new Set<FontPack>();
  private readonly loading = new Map<FontPack, Promise<void>>();
  private appliedLang: AppFontLang | null = null;

  private readonly stacks: Record<AppFontLang, string> = {
    en: `'Inter', 'Vazirmatn FD', sans-serif`,
    fa: `'Vazirmatn FD', sans-serif`,
    pa: `'Vazirmatn FD', sans-serif`,
    ar: `'noto-sans-arabic', 'Inter', sans-serif`,
    tr: `'Inter', sans-serif`,
    ru: `'Inter', sans-serif`,
  };

  private readonly packsByLang: Record<AppFontLang, FontPack[]> = {
    en: ['inter'],
    fa: ['vazir'],
    pa: ['vazir'],
    ar: ['noto', 'inter'],
    tr: ['inter'],
    ru: ['inter'],
  };

  private readonly packHref: Record<FontPack, string> = {
    vazir: 'assets/font/vazir/index.css',
    inter: 'assets/font/inter-v20-latin/index.css',
    noto: 'assets/font/noto-sans-arabic/index.css',
    baloo: 'assets/font/baloo-da-2-v26-latin/index.css',
  };

  /** Apply stack once per language; packs are cached and never re-injected. */
  applyForLang(lang: AppFontLang): void {
    const resolved = this.stacks[lang] ? lang : 'fa';

    if (this.appliedLang !== resolved) {
      this.appliedLang = resolved;
      this.document.documentElement.dataset['appFont'] = resolved;
      this.document.documentElement.style.setProperty(
        '--app-font-family',
        this.stacks[resolved],
      );
    }

    for (const pack of this.packsByLang[resolved]) {
      void this.ensurePack(pack);
    }
  }

  /** Optional helper if you want Baloo for a specific screen. */
  loadBaloo(): Promise<void> {
    return this.ensurePack('baloo');
  }

  private ensurePack(pack: FontPack): Promise<void> {
    if (this.loaded.has(pack)) {
      return Promise.resolve();
    }

    const inFlight = this.loading.get(pack);
    if (inFlight) {
      return inFlight;
    }

    // Vazir is already in the critical styles bundle.
    if (pack === 'vazir') {
      this.loaded.add(pack);
      return Promise.resolve();
    }

    const id = `font-pack-${pack}`;
    const existing = this.document.getElementById(id) as HTMLLinkElement | null;
    if (existing) {
      this.loaded.add(pack);
      return Promise.resolve();
    }

    const promise = new Promise<void>((resolve, reject) => {
      const link = this.document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      link.href = this.packHref[pack];
      link.onload = () => {
        this.loaded.add(pack);
        this.loading.delete(pack);
        resolve();
      };
      link.onerror = () => {
        this.loading.delete(pack);
        reject(new Error(`Failed to load font pack: ${pack}`));
      };
      this.document.head.appendChild(link);
    });

    this.loading.set(pack, promise);
    return promise;
  }
}
