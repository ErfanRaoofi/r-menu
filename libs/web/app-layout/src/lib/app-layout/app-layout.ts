import { AXSelectBoxModule } from '@acorex/components/select-box';
import { Component, inject, ViewEncapsulation } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { LanguageService } from '@lc/services';
import { MenuApiClient } from '@menu/shared-api-client';
import {
  applyDocumentLocale,
  type MenuLocale,
} from '@menu/ui-acorex-setup';
import { CartService } from '../cart.service';
import { PublicShellService } from '../public-shell.service';

@Component({
  selector: 'menu-web-app-layout',
  imports: [FormsModule, RouterModule, AXSelectBoxModule],
  templateUrl: './app-layout.html',
  styleUrl: './app-layout.css',
  encapsulation: ViewEncapsulation.None,
})
export class WebAppLayout {
  protected readonly shell = inject(PublicShellService);
  protected readonly cart = inject(CartService);
  protected readonly languageService = inject(LanguageService);
  private readonly api = inject(MenuApiClient);

  protected readonly languages: { id: MenuLocale; name: string }[] = [
    { id: 'fa-IR', name: 'فارسی' },
    { id: 'en-US', name: 'English' },
  ];

  protected onLocaleChange(locale: MenuLocale) {
    if (!locale || locale === this.shell.locale()) {
      return;
    }
    this.shell.setLocale(locale);
    applyDocumentLocale(locale);
    this.languageService.switchLang(
      this.languageService.getLangFromLocale(locale),
    );
  }

  protected isFa() {
    return this.shell.locale() === 'fa-IR';
  }

  protected callWaiter() {
    const tableCode = this.shell.tableCode();
    if (!tableCode) {
      return;
    }
    this.api
      .createWaiterCall({
        restaurantSlug: this.shell.slug(),
        tableCode,
      })
      .subscribe({
        next: () =>
          this.shell.showToast(
            this.isFa() ? 'گارسون فراخوانی شد' : 'Waiter has been called',
          ),
        error: () =>
          this.shell.showToast(
            this.isFa() ? 'خطا در فراخوانی' : 'Could not call waiter',
          ),
      });
  }
}
