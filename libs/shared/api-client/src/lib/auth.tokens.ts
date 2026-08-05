import { HttpContextToken } from '@angular/common/http';

/** Skip auth header / 401 refresh handling (login & refresh calls). */
export const SKIP_AUTH = new HttpContextToken<boolean>(() => false);

export const AUTH_STORAGE_KEYS = {
  accessToken: 'accessToken',
  refreshToken: 'refreshToken',
  user: 'authUser',
} as const;
