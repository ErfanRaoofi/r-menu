import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import type {
  CreateOrderRequest,
  LoginRequest,
  LoginResponse,
  OrderDto,
  PublicMenuDto,
  RestaurantDto,
  WaiterCallDto,
} from '@menu/shared-domain';
import { Router } from '@angular/router';


@Injectable({ providedIn: 'root' })
export class MenuApiClient {
  private readonly router = inject(Router);

  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1';

  private authHeaders(): HttpHeaders {
    const token =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem('accessToken')
        : null;
    return token
      ? new HttpHeaders({ Authorization: `Bearer ${token}` })
      : new HttpHeaders();
  }

  login(body: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.baseUrl}/auth/login`, body);
  }

  logout() {
    localStorage.clear();
    this.router.navigateByUrl('/login');
  }

  getPublicMenu(slug: string, locale = 'fa-IR'): Observable<PublicMenuDto> {
    const params = new HttpParams().set('locale', locale);
    return this.http.get<PublicMenuDto>(
      `${this.baseUrl}/menu/public/${slug}`,
      { params },
    );
  }

  getRestaurantBySlug(slug: string): Observable<RestaurantDto> {
    return this.http.get<RestaurantDto>(
      `${this.baseUrl}/restaurants/by-slug/${slug}`,
    );
  }

  createWaiterCall(body: {
    restaurantSlug: string;
    tableCode: string;
    note?: string;
  }): Observable<WaiterCallDto> {
    return this.http.post<WaiterCallDto>(`${this.baseUrl}/calls`, body);
  }

  createOrder(body: CreateOrderRequest): Observable<OrderDto> {
    return this.http.post<OrderDto>(`${this.baseUrl}/orders`, body);
  }

  getOrder(id: string): Observable<OrderDto> {
    return this.http.get<OrderDto>(`${this.baseUrl}/orders/${id}`);
  }

  listRestaurants(): Observable<RestaurantDto[]> {
    return this.http.get<RestaurantDto[]>(`${this.baseUrl}/restaurants`, {
      headers: this.authHeaders(),
    });
  }

  createRestaurant(body: {
    name: string;
    slug: string;
    address?: string;
    latitude?: number;
    longitude?: number;
    imageUrl?: string;
    localeDefault?: string;
    themeKey?: string;
  }): Observable<RestaurantDto> {
    return this.http.post<RestaurantDto>(`${this.baseUrl}/restaurants`, body, {
      headers: this.authHeaders(),
    });
  }

  updateRestaurant(
    id: string,
    body: {
      name?: string;
      address?: string | null;
      latitude?: number | null;
      longitude?: number | null;
      imageUrl?: string | null;
      isActive?: boolean;
      themeKey?: string;
    },
  ): Observable<RestaurantDto> {
    return this.http.patch<RestaurantDto>(
      `${this.baseUrl}/restaurants/${id}`,
      body,
      { headers: this.authHeaders() },
    );
  }

  listUsers(): Observable<unknown[]> {
    return this.http.get<unknown[]>(`${this.baseUrl}/users`, {
      headers: this.authHeaders(),
    });
  }

  listUsersByRestaurant(restaurantId: string): Observable<unknown[]> {
    return this.http.get<unknown[]>(
      `${this.baseUrl}/users/by-restaurant/${restaurantId}`,
      { headers: this.authHeaders() },
    );
  }

  registerUser(body: {
    email: string;
    password: string;
    fullName: string;
    role?: string;
    restaurantId?: string;
  }): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/auth/register`, body, {
      headers: this.authHeaders(),
    });
  }

  listOrders(restaurantId: string): Observable<unknown[]> {
    const params = new HttpParams().set('restaurantId', restaurantId);
    return this.http.get<unknown[]>(`${this.baseUrl}/orders`, {
      headers: this.authHeaders(),
      params,
    });
  }

  listCalls(restaurantId: string): Observable<unknown[]> {
    const params = new HttpParams().set('restaurantId', restaurantId);
    return this.http.get<unknown[]>(`${this.baseUrl}/calls`, {
      headers: this.authHeaders(),
      params,
    });
  }

  updateOrderStatus(id: string, status: string): Observable<unknown> {
    return this.http.patch(
      `${this.baseUrl}/orders/${id}/status`,
      { status },
      { headers: this.authHeaders() },
    );
  }

  updateCallStatus(id: string, status: string): Observable<unknown> {
    return this.http.patch(
      `${this.baseUrl}/calls/${id}`,
      { status },
      { headers: this.authHeaders() },
    );
  }

  listCategories(restaurantId: string): Observable<unknown[]> {
    return this.http.get<unknown[]>(
      `${this.baseUrl}/menu/categories/${restaurantId}`,
      { headers: this.authHeaders() },
    );
  }

  listItems(restaurantId: string): Observable<unknown[]> {
    return this.http.get<unknown[]>(
      `${this.baseUrl}/menu/items/${restaurantId}`,
      { headers: this.authHeaders() },
    );
  }

  createCategory(body: unknown): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/menu/categories`, body, {
      headers: this.authHeaders(),
    });
  }

  deleteCategory(id: string): Observable<unknown> {
    return this.http.delete(`${this.baseUrl}/menu/categories/${id}`, {
      headers: this.authHeaders(),
    });
  }

  createItem(body: unknown): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/menu/items`, body, {
      headers: this.authHeaders(),
    });
  }

  updateItem(id: string, body: unknown): Observable<unknown> {
    return this.http.patch(`${this.baseUrl}/menu/items/${id}`, body, {
      headers: this.authHeaders(),
    });
  }

  deleteItem(id: string): Observable<unknown> {
    return this.http.delete(`${this.baseUrl}/menu/items/${id}`, {
      headers: this.authHeaders(),
    });
  }

  uploadImage(file: File): Observable<{ url: string }> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ url: string }>(`${this.baseUrl}/uploads/image`, formData, {
      headers: this.authHeaders(),
    });
  }

  listTables(restaurantId: string): Observable<unknown[]> {
    return this.http.get<unknown[]>(`${this.baseUrl}/tables/${restaurantId}`, {
      headers: this.authHeaders(),
    });
  }
}
