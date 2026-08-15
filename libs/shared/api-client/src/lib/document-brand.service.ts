import { Injectable } from '@angular/core';
import { resolveMediaUrl } from '@menu/shared-domain';

export type BrandRestaurant = {
  name?: string | null;
  logoUrl?: string | null;
};

const FAVICON_SELECTOR = 'link[data-app-favicon], link[rel="icon"], link[rel="shortcut icon"]';

/**
 * Updates browser tab title and favicon from the active restaurant brand.
 */
@Injectable({ providedIn: 'root' })
export class DocumentBrandService {
  private defaultTitle = 'Menu';
  private defaultFaviconHref = 'favicon.ico';

  /** Call once from each app root with that app's fallback branding. */
  configureDefaults(options: { title: string; faviconHref?: string }) {
    this.defaultTitle = options.title;
    if (options.faviconHref) {
      this.defaultFaviconHref = options.faviconHref;
    }
  }

  applyFromRestaurant(restaurant: BrandRestaurant | null | undefined) {
    if (typeof document === 'undefined') {
      return;
    }

    const name = restaurant?.name?.trim();
    document.title = name || this.defaultTitle;

    const logo = resolveMediaUrl(restaurant?.logoUrl);
    this.setFavicon(logo || this.defaultFaviconHref);
  }

  reset() {
    this.applyFromRestaurant(null);
  }

  private setFavicon(href: string) {
    let link = document.querySelector<HTMLLinkElement>(FAVICON_SELECTOR);
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('data-app-favicon', 'true');
      link.rel = 'icon';
      document.head.appendChild(link);
    } else {
      link.setAttribute('data-app-favicon', 'true');
    }

    const lower = href.toLowerCase();
    if (lower.endsWith('.svg')) {
      link.type = 'image/svg+xml';
    } else if (lower.endsWith('.png')) {
      link.type = 'image/png';
    } else if (lower.endsWith('.webp')) {
      link.type = 'image/webp';
    } else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
      link.type = 'image/jpeg';
    } else {
      link.type = 'image/x-icon';
    }

    // Avoid appending query on data URLs / already-versioned absolute URLs poorly;
    // still bust cache for same-path logo updates.
    if (href.startsWith('data:')) {
      link.href = href;
      return;
    }
    const sep = href.includes('?') ? '&' : '?';
    link.href = `${href}${sep}v=1`;
  }
}
