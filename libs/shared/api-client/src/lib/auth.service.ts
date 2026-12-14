import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, Injector, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ENVIRONMENT } from '@lc/environment';
import {
  Role,
  type AuthUser,
  type ForgotPasswordRequest,
  type ForgotPasswordResponse,
  type LoginRequest,
  type LoginResponse,
  type ResetPasswordRequest,
  type SignupRequest,
} from '@menu/shared-domain';
import { Observable, catchError, finalize, shareReplay, tap, throwError } from 'rxjs';
import { AUTH_STORAGE_KEYS, SKIP_AUTH } from './auth.tokens';
import { RestaurantContextService } from './restaurant-context';
import { AdminNavMenuService } from './admin-nav-menu.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly env = inject(ENVIRONMENT);
  private readonly injector = inject(Injector);

  private readonly userSignal = signal<AuthUser | null>(this.readUser());
  private refreshInFlight$: Observable<LoginResponse> | null = null;

  readonly user = this.userSignal.asReadonly();
  // Depends on userSignal (set on login/logout), so it is re-evaluated after the
  // tokens are written. Reading localStorage directly is not reactive: if this was
  // first evaluated while logged out, it stayed false after login until a reload.
  readonly isAuthenticated = computed(() => {
    const user = this.userSignal();
    return !!user && !!this.getAccessToken();
  });

  private get authURL() {
    return this.env.authURL;
  }

  constructor() {
    this.migrateLegacyStorage();
  }

  login(body: LoginRequest): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${this.authURL}/login`, body, {
        context: new HttpContext().set(SKIP_AUTH, true),
      })
      .pipe(tap((res) => this.persistSession(res)));
  }

  signup(body: SignupRequest): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${this.authURL}/signup`, body, {
        context: new HttpContext().set(SKIP_AUTH, true),
      })
      .pipe(tap((res) => this.persistSession(res)));
  }

  forgotPassword(
    body: ForgotPasswordRequest,
  ): Observable<ForgotPasswordResponse> {
    return this.http.post<ForgotPasswordResponse>(
      `${this.authURL}/forgot-password`,
      body,
      { context: new HttpContext().set(SKIP_AUTH, true) },
    );
  }

  resetPassword(body: ResetPasswordRequest): Observable<{ ok: boolean }> {
    return this.http.post<{ ok: boolean }>(
      `${this.authURL}/reset-password`,
      body,
      { context: new HttpContext().set(SKIP_AUTH, true) },
    );
  }

  /**
   * Creates a user for a restaurant. Does not replace the current admin session.
   */
  register(body: {
    email: string;
    password: string;
    fullName: string;
    role?: string;
    restaurantId?: string;
  }): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.authURL}/register`, body);
  }

  refreshToken(): Observable<LoginResponse> {
    if (this.refreshInFlight$) {
      return this.refreshInFlight$;
    }

    const refreshToken = this.getRefreshToken();
    if (!refreshToken) {
      return throwError(() => new Error('No refresh token'));
    }

    this.refreshInFlight$ = this.http
      .post<LoginResponse>(
        `${this.authURL}/refresh`,
        { refreshToken },
        { context: new HttpContext().set(SKIP_AUTH, true) },
      )
      .pipe(
        tap((res) => this.persistSession(res)),
        catchError((err) => {
          this.clearSession();
          return throwError(() => err);
        }),
        finalize(() => {
          this.refreshInFlight$ = null;
        }),
        shareReplay(1),
      );

    return this.refreshInFlight$;
  }

  logout(options: { redirect?: boolean } = { redirect: true }) {
    this.clearSession();
    try {
      this.injector.get(RestaurantContextService).clearRestaurant();
    } catch {
      // Restaurant context may be unavailable in some bootstrap edge cases.
    }
    try {
      this.injector.get(AdminNavMenuService).clear();
    } catch {
      // Nav menu cache may be unavailable in some bootstrap edge cases.
    }
    if (options.redirect !== false) {
      void this.router.navigateByUrl('/login');
    }
  }

  getAccessToken(): string | null {
    return this.readString(AUTH_STORAGE_KEYS.accessToken);
  }

  getRefreshToken(): string | null {
    return this.readString(AUTH_STORAGE_KEYS.refreshToken);
  }

  getUser(): AuthUser | null {
    return this.userSignal();
  }

  hasRole(role: Role | string): boolean {
    return !!this.userSignal()?.roles.some((r) => r.role === role);
  }

  isSuperAdmin(): boolean {
    return this.hasRole(Role.SUPER_ADMIN);
  }

  isRestaurantAdmin(restaurantId?: string): boolean {
    const user = this.userSignal();
    if (!user) {
      return false;
    }
    return user.roles.some(
      (r) =>
        r.role === Role.RESTAURANT_ADMIN &&
        (!restaurantId || r.restaurantId === restaurantId),
    );
  }

  persistSession(res: LoginResponse) {
    this.writeString(AUTH_STORAGE_KEYS.accessToken, res.tokens.accessToken);
    this.writeString(AUTH_STORAGE_KEYS.refreshToken, res.tokens.refreshToken);
    this.writeJson(AUTH_STORAGE_KEYS.user, res.user);
    this.userSignal.set(res.user);
  }

  clearSession() {
    this.remove(AUTH_STORAGE_KEYS.accessToken);
    this.remove(AUTH_STORAGE_KEYS.refreshToken);
    this.remove(AUTH_STORAGE_KEYS.user);
    this.userSignal.set(null);
  }

  private readUser(): AuthUser | null {
    if (typeof localStorage === 'undefined') {
      return null;
    }
    try {
      const raw = localStorage.getItem(AUTH_STORAGE_KEYS.user);
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  }

  private readString(key: string): string | null {
    if (typeof localStorage === 'undefined') {
      return null;
    }
    return localStorage.getItem(key);
  }

  private writeString(key: string, value: string) {
    localStorage.setItem(key, value);
  }

  private writeJson(key: string, value: unknown) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  private remove(key: string) {
    localStorage.removeItem(key);
  }

  /** Align older AXLocalStorage / snake_case keys if present. */
  private migrateLegacyStorage() {
    if (typeof localStorage === 'undefined') {
      return;
    }

    const access =
      localStorage.getItem(AUTH_STORAGE_KEYS.accessToken) ||
      localStorage.getItem('access_token');
    const refresh =
      localStorage.getItem(AUTH_STORAGE_KEYS.refreshToken) ||
      localStorage.getItem('refresh_token');

    if (access && !localStorage.getItem(AUTH_STORAGE_KEYS.accessToken)) {
      localStorage.setItem(AUTH_STORAGE_KEYS.accessToken, access);
    }
    if (refresh && !localStorage.getItem(AUTH_STORAGE_KEYS.refreshToken)) {
      localStorage.setItem(AUTH_STORAGE_KEYS.refreshToken, refresh);
    }
  }
}
