import { AXToastService } from '@acorex/components/toast';
import { AXLocalStorageService } from '@acorex/core/storage';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { ENVIRONMENT } from '@lc/environment';
import { LanguageService } from '@lc/services';
import { catchError, switchMap, tap, throwError } from 'rxjs';
import { MenuApiClient } from '@menu/shared-api-client';


export const PublicInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  // const authService = inject(AuthService);
  const localStorageService = inject(AXLocalStorageService);
  const toastService = inject(AXToastService);
  const environment = inject(ENVIRONMENT);
  const languageService = inject(LanguageService);
  const authService = inject(MenuApiClient);


  const token = localStorageService.get('access_token');

  const locale = languageService.getLocaleFromLocalStorage() || 'en-US';

  // ✅ افزودن هدر Authorization (در صورت وجود)
  let modifiedReq = req;
  let headers: any = {
    'Accept-Language': languageService.getLangFromLocale(locale),
    // 'Accept-Language': 'en',
  };
  if (token) {
    headers = { ...headers, Authorization: `Bearer ${token}` };
  }
  modifiedReq = req.clone({
    setHeaders: headers,
  });

  // ✅ لاگ درخواست در حالت توسعه
  // if (!environment.production) {
  //   console.log('%c➡️ [HTTP Request]', 'color: dodgerblue; font-weight: bold;', modifiedReq.method, modifiedReq.url);
  // }

  // بازگرداندن پاسخ و هندل‌کردن خطاها
  return next(modifiedReq).pipe(
    tap((event: any) => {
      // ✅ لاگ پاسخ در حالت توسعه
      // if (event instanceof HttpResponse && !environment.production) {
      // console.log('%c⬅️ [HTTP Response]', 'color: limegreen; font-weight: bold;', event.status, modifiedReq.url, event.body);
      // }
    }),
    catchError((error: HttpErrorResponse) => {
      console.error(error);

      // حالت‌های خاص خطا
      if (error.status === 401) {
        console.warn('⚠️ Unauthorized (401) — attempting token refresh...');
        const refreshToken = localStorageService.get('refresh_token');

        // if (refreshToken) {
        //   // 👉 تلاش برای رفرش توکن در صورت داشتن refresh token
        //   return authService.refreshToken().pipe(
        //     tap((r) => {
        //       console.info('🔁 Token refreshed successfully:', r);
        //     }),
        //     catchError((refreshErr) => {
        //       console.error('❌ Refresh token failed:', refreshErr);
        //       authService.logout();
        //       return throwError(() => refreshErr);
        //     }),
        //     // بعد از موفقیت در refresh، درخواست فعلی دوباره اجرا می‌شود
        //     switchMap(() => {
        //       const newToken = localStorageService.get('access_token');
        //       const retriedReq = modifiedReq.clone({
        //         setHeaders: {
        //           Authorization: `Bearer ${newToken}`,
        //         },
        //       });
        //       return next(retriedReq);
        //     }),
        //   );
        // } else {
          // بدون refresh token → خروج از سیستم
          console.warn('🚨 No refresh token — logging out');
          authService.logout();
        // }
      } else if (error.status === 403) {
        console.error('🚫 Forbidden (403) — access denied');
        toastService.danger('Access Denied');
        // authService.logout();
      } else if (error.status === 409) {
        console.error('🚫 Forbidden (409) — access denied');
        if (error?.error?.messages?.length) {
          error?.error.messages.forEach((element: any) => {
            // toastService.danger(element.description);
            toastService.show({ title: element.description, color: 'danger', timeOut: 5000 });
          });
        }
      } else if (error.status === 400) {
        console.error('🚫 Forbidden (400) — access denied');
        if (error?.error?.messages?.length) {
          error?.error.messages.forEach((element: any) => {
            // toastService.danger(element.description);
            toastService.show({ title: element.description, color: 'danger', timeOut: 5000 });
          });
        } else {
          // toastService.danger(error?.error?.error);
          toastService.show({ title: error?.error?.error, color: 'danger', timeOut: 5000 });
        }
      } else if (error.status >= 500) {
        // toastService.danger('A server error occurred. Please try again later.');
        toastService.show({ title: 'A server error occurred. Please try again later.', color: 'danger', timeOut: 5000 });
        console.error('💥 Server error', error);
      } else {
        console.error(`❗ HTTP error ${error.status}:`, error.message);
      }

      // ✅ پرتاب مجدد خطا برای هندل بعدی
      return throwError(() => error);
    }),
  );
};
