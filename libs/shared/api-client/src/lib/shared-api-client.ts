import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ENVIRONMENT } from '@lc/environment';
import type {
  AdminUserDto,
  CreateAdminUserRequest,
  CreateOrderRequest,
  OrderDto,
  PublicMenuDto,
  RestaurantDto,
  UpdateAdminUserRequest,
  WaiterCallDto,
} from '@menu/shared-domain';

@Injectable({ providedIn: 'root' })
export class MenuApiClient {
  private readonly http = inject(HttpClient);
  private readonly env = inject(ENVIRONMENT);

  private get apiURL() {
    return this.env.apiURL;
  }

  getPublicMenu(slug: string, locale = 'fa-IR'): Observable<PublicMenuDto> {
    const params = new HttpParams().set('locale', locale);
    return this.http.get<PublicMenuDto>(
      `${this.apiURL}/menu/public/${slug}`,
      { params },
    );
  }

  getRestaurantBySlug(slug: string): Observable<RestaurantDto> {
    return this.http.get<RestaurantDto>(
      `${this.apiURL}/restaurants/by-slug/${slug}`,
    );
  }

  createWaiterCall(body: {
    restaurantSlug: string;
    tableCode: string;
    note?: string;
  }): Observable<WaiterCallDto> {
    return this.http.post<WaiterCallDto>(`${this.apiURL}/calls`, body);
  }

  createOrder(body: CreateOrderRequest): Observable<OrderDto> {
    return this.http.post<OrderDto>(`${this.apiURL}/orders`, body);
  }

  getOrder(id: string): Observable<OrderDto> {
    return this.http.get<OrderDto>(`${this.apiURL}/orders/${id}`);
  }

  listRestaurants(): Observable<RestaurantDto[]> {
    return this.http.get<RestaurantDto[]>(`${this.apiURL}/restaurants`);
  }

  createRestaurant(body: {
    name: string;
    slug: string;
    address?: string;
    latitude?: number;
    longitude?: number;
    imageUrl?: string;
    logoUrl?: string;
    localeDefault?: string;
    themeKey?: string;
  }): Observable<RestaurantDto> {
    return this.http.post<RestaurantDto>(`${this.apiURL}/restaurants`, body);
  }

  updateRestaurant(
    id: string,
    body: {
      name?: string;
      address?: string | null;
      latitude?: number | null;
      longitude?: number | null;
      imageUrl?: string | null;
      logoUrl?: string | null;
      isActive?: boolean;
      themeKey?: string;
    },
  ): Observable<RestaurantDto> {
    return this.http.patch<RestaurantDto>(
      `${this.apiURL}/restaurants/${id}`,
      body,
    );
  }

  listUsers(): Observable<AdminUserDto[]> {
    return this.http.get<AdminUserDto[]>(`${this.apiURL}/users`);
  }

  listUsersByRestaurant(restaurantId: string): Observable<AdminUserDto[]> {
    return this.http.get<AdminUserDto[]>(
      `${this.apiURL}/users/by-restaurant/${restaurantId}`,
    );
  }

  getUser(id: string): Observable<AdminUserDto> {
    return this.http.get<AdminUserDto>(`${this.apiURL}/users/${id}`);
  }

  lookupUserByEmail(email: string): Observable<AdminUserDto | null> {
    const params = new HttpParams().set('email', email);
    return this.http.get<AdminUserDto | null>(`${this.apiURL}/users/lookup`, {
      params,
    });
  }

  createUser(body: CreateAdminUserRequest): Observable<AdminUserDto> {
    return this.http.post<AdminUserDto>(`${this.apiURL}/users`, body);
  }

  updateUser(
    id: string,
    body: UpdateAdminUserRequest,
  ): Observable<AdminUserDto> {
    return this.http.patch<AdminUserDto>(`${this.apiURL}/users/${id}`, body);
  }

  assignUserRoles(
    id: string,
    roles: Array<{ role: string; restaurantId: string | null }>,
  ): Observable<AdminUserDto> {
    return this.http.post<AdminUserDto>(`${this.apiURL}/users/${id}/roles`, {
      roles,
    });
  }

  listOrders(restaurantId: string): Observable<unknown[]> {
    const params = new HttpParams().set('restaurantId', restaurantId);
    return this.http.get<unknown[]>(`${this.apiURL}/orders`, { params });
  }

  listCalls(restaurantId: string): Observable<unknown[]> {
    const params = new HttpParams().set('restaurantId', restaurantId);
    return this.http.get<unknown[]>(`${this.apiURL}/calls`, { params });
  }

  updateOrderStatus(id: string, status: string): Observable<unknown> {
    return this.http.patch(`${this.apiURL}/orders/${id}/status`, { status });
  }

  updateCallStatus(id: string, status: string): Observable<unknown> {
    return this.http.patch(`${this.apiURL}/calls/${id}`, { status });
  }

  listCategories(restaurantId: string): Observable<unknown[]> {
    return this.http.get<unknown[]>(
      `${this.apiURL}/menu/categories/${restaurantId}`,
    );
  }

  listItems(restaurantId: string): Observable<unknown[]> {
    return this.http.get<unknown[]>(`${this.apiURL}/menu/items/${restaurantId}`);
  }

  createCategory(body: {
    restaurantId: string;
    imageUrl?: string;
    sortOrder?: number;
    translations: Array<{ locale: string; name: string }>;
  }): Observable<unknown> {
    return this.http.post(`${this.apiURL}/menu/categories`, body);
  }

  updateCategory(
    id: string,
    body: {
      imageUrl?: string | null;
      isActive?: boolean;
      sortOrder?: number;
      translations?: Array<{ locale: string; name: string }>;
    },
  ): Observable<unknown> {
    return this.http.patch(`${this.apiURL}/menu/categories/${id}`, body);
  }

  deleteCategory(id: string): Observable<unknown> {
    return this.http.delete(`${this.apiURL}/menu/categories/${id}`);
  }

  createItem(body: unknown): Observable<unknown> {
    return this.http.post(`${this.apiURL}/menu/items`, body);
  }

  updateItem(id: string, body: unknown): Observable<unknown> {
    return this.http.patch(`${this.apiURL}/menu/items/${id}`, body);
  }

  deleteItem(id: string): Observable<unknown> {
    return this.http.delete(`${this.apiURL}/menu/items/${id}`);
  }

  uploadImage(file: File): Observable<{ url: string }> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ url: string }>(
      `${this.apiURL}/uploads/image`,
      formData,
    );
  }

  listTables(restaurantId: string): Observable<unknown[]> {
    return this.http.get<unknown[]>(`${this.apiURL}/tables/${restaurantId}`);
  }
}
