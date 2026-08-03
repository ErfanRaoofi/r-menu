import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';

@Injectable({ providedIn: 'root' })
export class RedirectService {
  private readonly ALLOWED_EXTERNAL_HOSTS = ['localhost', 'tebsalam.com', 'easymedtrip.com'];

  private router = inject(Router);

  /* =========================
     Public API
  ========================= */

  extractRedirect(params: any): string | null {
    return params?.redirect ?? null;
  }

  navigate(redirect: string, externalParams: Record<string, string> = {}): void {
    if (this.isExternal(redirect)) {
      if (!this.isSafeExternal(redirect)) {
        console.warn('Unsafe redirect blocked');
        return;
      }

      const url = this.buildExternalUrl(redirect, externalParams);
      window.location.href = url;
      return;
    }

    // ✅ INTERNAL — NO TOKEN EVER
    const { path, query } = this.parseInternalRedirect(redirect);

    this.router.navigate([path], { queryParams: query });
  }

  /* =========================
     Helpers
  ========================= */

  isExternal(url: string): boolean {
    return /^https?:\/\//i.test(url);
  }

  private isSafeExternal(url: string): boolean {
    try {
      const parsed = new URL(url);
      return this.ALLOWED_EXTERNAL_HOSTS.some((host) => parsed.hostname.endsWith(host));
    } catch {
      return false;
    }
  }

  private buildExternalUrl(redirect: string, params: Record<string, string>): string {
    const url = new URL(redirect);

    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));

    return url.toString();
  }

  // ✅ این قسمت مشکل internal رو کامل حل می‌کنه
  private parseInternalRedirect(redirect: string): { path: string; query: Record<string, string> } {
    const [path, queryString] = redirect.split('?');

    if (!queryString) {
      return { path, query: {} };
    }

    const params = new URLSearchParams(queryString);
    const query: Record<string, string> = {};

    params.forEach((value, key) => {
      query[key] = value;
    });

    return { path, query };
  }
}
