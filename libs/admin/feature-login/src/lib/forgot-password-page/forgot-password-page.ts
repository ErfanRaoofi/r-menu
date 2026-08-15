import { Component, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AXButtonComponent } from '@acorex/components/button';
import { AXFormComponent, AXFormModule } from '@acorex/components/form';
import { AXLabelModule } from '@acorex/components/label';
import { AXLoadingComponent } from '@acorex/components/loading';
import { AXTextBoxModule } from '@acorex/components/text-box';
import { AuthService } from '@menu/shared-api-client';
import { applyDocumentLocale } from '@menu/ui-acorex-setup';

@Component({
  selector: 'menu-forgot-password-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    AXTextBoxModule,
    AXButtonComponent,
    AXLabelModule,
    AXFormModule,
    AXLoadingComponent,
  ],
  templateUrl: './forgot-password-page.html',
  styleUrl: './forgot-password-page.css',
})
export class ForgotPasswordPageComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  formRef = viewChild<AXFormComponent>('formRef');

  email = '';
  readonly isLoading = signal(false);
  readonly message = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  constructor() {
    applyDocumentLocale('fa-IR');
  }

  handleSubmit() {
    this.formRef()
      ?.validate()
      .then((valid) => {
        if (valid.result) {
          this.submit();
        }
      });
  }

  private submit() {
    if (this.isLoading()) {
      return;
    }
    this.isLoading.set(true);
    this.error.set(null);
    this.message.set(null);

    this.auth.forgotPassword({ email: this.email.trim() }).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.message.set(res.message);
        if (res.resetToken) {
          void this.router.navigate(['/reset-password'], {
            queryParams: { token: res.resetToken },
          });
        }
      },
      error: () => {
        this.isLoading.set(false);
        this.error.set('درخواست بازیابی ناموفق بود.');
      },
    });
  }
}
