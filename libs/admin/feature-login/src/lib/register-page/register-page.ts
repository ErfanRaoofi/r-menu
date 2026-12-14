import { Component, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AXButtonComponent } from '@acorex/components/button';
import { AXFormComponent, AXFormModule } from '@acorex/components/form';
import { AXLabelModule } from '@acorex/components/label';
import { AXPasswordBoxComponent } from '@acorex/components/password-box';
import { AXSkeletonComponent } from '@acorex/components/skeleton';
import { AXTextBoxModule } from '@acorex/components/text-box';
import {
  AuthService,
  RestaurantContextService,
} from '@menu/shared-api-client';
import { applyDocumentLocale } from '@menu/ui-acorex-setup';

@Component({
  selector: 'menu-register-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    AXTextBoxModule,
    AXButtonComponent,
    AXLabelModule,
    AXFormModule,
    AXSkeletonComponent,
    AXPasswordBoxComponent,
  ],
  templateUrl: './register-page.html',
  host: { class: 'block h-full' },
})
export class RegisterPageComponent {
  private readonly auth = inject(AuthService);
  private readonly restaurantCtx = inject(RestaurantContextService);
  private readonly router = inject(Router);

  formRef = viewChild<AXFormComponent>('formRef');

  fullName = '';
  email = '';
  password = '';
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);

  constructor() {
    applyDocumentLocale('fa-IR');
  }

  handleSubmit() {
    this.formRef()
      ?.validate()
      .then((valid) => {
        if (valid.result) {
          this.signup();
        }
      });
  }

  private signup() {
    if (this.isLoading()) {
      return;
    }
    this.isLoading.set(true);
    this.error.set(null);

    this.auth
      .signup({
        fullName: this.fullName.trim(),
        email: this.email.trim(),
        password: this.password,
      })
      .subscribe({
        next: () => {
          this.restaurantCtx.clearRestaurant();
          this.isLoading.set(false);
          void this.router.navigateByUrl('/select-restaurant');
        },
        error: (err) => {
          this.isLoading.set(false);
          const status = err?.status;
          this.error.set(
            status === 409
              ? 'این ایمیل قبلاً ثبت شده است'
              : 'ثبت‌نام ناموفق بود. دوباره تلاش کنید.',
          );
        },
      });
  }
}
