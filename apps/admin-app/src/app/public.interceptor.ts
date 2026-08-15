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

/** NestJS / validation payload shapes we surface in toasts. */
function extractErrorMessages(error: HttpErrorResponse): string[] {
  const body = error?.error;
  if (!body) {
    return [];
  }

  // Legacy: { messages: [{ description }] }
  const legacy = body.messages;
  if (Array.isArray(legacy) && legacy.length) {
    return legacy
      .map((item: { description?: string } | string) =>
        typeof item === 'string' ? item : item?.description,
      )
      .filter((m): m is string => !!m?.trim());
  }

  // NestJS: { message: string | string[], error?: string, statusCode?: number }
  const message = body.message;
  if (Array.isArray(message) && message.length) {
    return message
      .map((m) => (typeof m === 'string' ? m : String(m)))
      .filter((m) => !!m.trim());
  }
  if (typeof message === 'string' && message.trim()) {
    return [message.trim()];
  }

  if (typeof body.error === 'string' && body.error.trim()) {
    return [body.error.trim()];
  }

  return [];
}

function showErrorToasts(toastService: AXToastService, titles: string[]) {
  const list = titles.length ? titles : ['خطای درخواست'];
  for (const title of list) {
    toastService.show({
      title,
      color: 'danger',
      timeOut: 5000,
    });
  }
}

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
          auth.logout();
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
            auth.logout();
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
        showErrorToasts(toastService, extractErrorMessages(error));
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
