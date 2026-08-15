import { Component, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  AuthService,
  RestaurantContextService,
} from '@menu/shared-api-client';
import { applyDocumentLocale } from '@menu/ui-acorex-setup';

import { AXQrcodeModule } from '@acorex/components/qrcode';

import { AXButtonComponent } from '@acorex/components/button';
import { AXCheckBoxComponent } from '@acorex/components/check-box';
import { AXFormComponent, AXFormModule } from '@acorex/components/form';
import { AXLabelModule } from '@acorex/components/label';
import { AXLoadingComponent } from '@acorex/components/loading';
import { AXPasswordBoxComponent } from '@acorex/components/password-box';
import { AXTextBoxModule } from '@acorex/components/text-box';
import { AXTranslationModule } from '@acorex/core/translation';

import { AsyncPipe } from '@angular/common';

@Component({
  selector: 'menu-login-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    AXTextBoxModule,
    AXButtonComponent,
    AXLabelModule,
    AXFormModule,
    AXQrcodeModule,
    AXLoadingComponent,
    AXCheckBoxComponent,
    AXPasswordBoxComponent,
    AXTranslationModule,
    AsyncPipe,
  ],
  templateUrl: './login-page.html',
  styleUrl: './login-page.css',
})
export class LoginPageComponent {
  private readonly auth = inject(AuthService);
  private readonly restaurantCtx = inject(RestaurantContextService);
  private readonly router = inject(Router);

  fromValid = viewChild<AXFormComponent>('fromValid');

  email = 'admin@menu.local';
  password = 'Admin123!';
  readonly isLoading = signal(false);

  constructor() {
    applyDocumentLocale('fa-IR');
  }

  performLogin() {
    if (this.isLoading()) {
      return;
    }
    this.isLoading.set(true);

    this.auth.login({ email: this.email, password: this.password }).subscribe({
      next: () => {
        this.restaurantCtx.clearRestaurant();
        this.isLoading.set(false);
        void this.router.navigateByUrl('/select-restaurant');
      },
      error: () => this.isLoading.set(false),
    });
  }

  handleLogin() {
    this.fromValid()
      ?.validate()
      .then((valid) => {
        if (valid.result) {
          this.performLogin();
        }
      });
  }
}
