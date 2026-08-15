import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AXButtonComponent } from '@acorex/components/button';
import { AXFormComponent, AXFormModule } from '@acorex/components/form';
import { AXLabelModule } from '@acorex/components/label';
import { AXLoadingComponent } from '@acorex/components/loading';
import { AXPasswordBoxComponent } from '@acorex/components/password-box';
import { AuthService } from '@menu/shared-api-client';
import { applyDocumentLocale } from '@menu/ui-acorex-setup';

@Component({
  selector: 'menu-reset-password-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    AXButtonComponent,
    AXLabelModule,
    AXFormModule,
    AXLoadingComponent,
    AXPasswordBoxComponent,
  ],
  templateUrl: './reset-password-page.html',
  styleUrl: './reset-password-page.css',
})
export class ResetPasswordPageComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  formRef = viewChild<AXFormComponent>('formRef');

  token = '';
  password = '';
  confirmPassword = '';
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);
  readonly success = signal(false);

  constructor() {
    applyDocumentLocale('fa-IR');
  }

  ngOnInit() {
    this.token = this.route.snapshot.queryParamMap.get('token') || '';
    if (!this.token) {
      this.error.set('لینک بازیابی نامعتبر است.');
    }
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
    if (this.isLoading() || !this.token) {
      return;
    }
    if (this.password !== this.confirmPassword) {
      this.error.set('رمز عبور و تکرار آن یکسان نیستند.');
      return;
    }
    if (this.password.length < 6) {
      this.error.set('رمز عبور باید حداقل ۶ کاراکتر باشد.');
      return;
    }

    this.isLoading.set(true);
    this.error.set(null);

    this.auth
      .resetPassword({ token: this.token, password: this.password })
      .subscribe({
        next: () => {
          this.isLoading.set(false);
          this.success.set(true);
          setTimeout(() => void this.router.navigateByUrl('/login'), 1200);
        },
        error: () => {
          this.isLoading.set(false);
          this.error.set('بازیابی رمز ناموفق بود. لینک را دوباره درخواست کنید.');
        },
      });
  }
}
