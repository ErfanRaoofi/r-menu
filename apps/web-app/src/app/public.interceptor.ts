import { AXToastService } from '@acorex/components/toast';
import {
  HttpErrorResponse,
  HttpInterceptorFn,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { LanguageService } from '@lc/services';
import { AuthService, SKIP_AUTH } from '@menu/shared-api-client';
import {
  catchError,
  switchMap,
  throwError,
} from 'rxjs';

export const PublicInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const toastService = inject(AXToastService);
  const languageService = inject(LanguageService);

  const skipAuth = req.context.get(SKIP_AUTH);
  const locale = languageService.getLocaleFromLocalStorage() || 'fa-IR';
  const headers: Record<string, string> = {
    'Accept-Language': languageService.getLangFromLocale(locale),
  };

  if (!skipAuth) {
    const token = auth.getAccessToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  const modifiedReq = req.clone({ setHeaders: headers });

  return next(modifiedReq).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && !skipAuth) {
        if (!auth.getRefreshToken()) {
          // Public web has no admin login route — clear session quietly.
          auth.logout({ redirect: false });
          return throwError(() => error);
        }

        return auth.refreshToken().pipe(
          switchMap(() => {
            const newToken = auth.getAccessToken();
            const retried = modifiedReq.clone({
              setHeaders: newToken
                ? { Authorization: `Bearer ${newToken}` }
                : {},
            });
            return next(retried);
          }),
          catchError((refreshErr) => {
            auth.logout({ redirect: false });
            return throwError(() => refreshErr);
          }),
        );
      }

      if (error.status === 403) {
        toastService.show({
          title: 'دسترسی مجاز نیست',
          color: 'danger',
          timeOut: 5000,
        });
      } else if (error.status === 409 || error.status === 400) {
        const messages = error?.error?.messages;
        if (Array.isArray(messages) && messages.length) {
          messages.forEach((element: { description?: string }) => {
            toastService.show({
              title: element.description || 'خطای درخواست',
              color: 'danger',
              timeOut: 5000,
            });
          });
        } else {
          toastService.show({
            title: error?.error?.error || error?.error?.message || 'خطای درخواست',
            color: 'danger',
            timeOut: 5000,
          });
        }
      } else if (error.status >= 500) {
        toastService.show({
          title: 'خطای سرور. دوباره تلاش کنید.',
          color: 'danger',
          timeOut: 5000,
        });
      }

      return throwError(() => error);
    }),
  );
};
