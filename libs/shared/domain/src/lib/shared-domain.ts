export enum Role {
  SUPER_ADMIN = 'SUPER_ADMIN',
  RESTAURANT_ADMIN = 'RESTAURANT_ADMIN',
  STAFF = 'STAFF',
}

export enum WaiterCallStatus {
  PENDING = 'PENDING',
  ACKNOWLEDGED = 'ACKNOWLEDGED',
  CLOSED = 'CLOSED',
}

export enum OrderStatus {
  DRAFT = 'DRAFT',
  SUBMITTED = 'SUBMITTED',
  PREPARING = 'PREPARING',
  READY = 'READY',
  SERVED = 'SERVED',
  CANCELLED = 'CANCELLED',
}

export const SUPPORTED_LOCALES = ['fa-IR', 'en-US'] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: SupportedLocale = 'fa-IR';

export const THEME_KEYS = ['classic', 'modern', 'night'] as const;
export type ThemeKey = (typeof THEME_KEYS)[number];

export interface BrandColors {
  primary?: string;
  secondary?: string;
  accent?: string;
  surface?: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  roles: Array<{
    role: Role;
    restaurantId: string | null;
  }>;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: AuthUser;
  tokens: AuthTokens;
}

export interface AdminUserRoleDto {
  id?: string;
  role: Role;
  restaurantId: string | null;
}

export interface AdminUserDto {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  createdAt?: string;
  roles: AdminUserRoleDto[];
}

export interface CreateAdminUserRequest {
  email: string;
  password: string;
  fullName: string;
  isActive?: boolean;
  roles: Array<{ role: Role | string; restaurantId: string | null }>;
}

export interface UpdateAdminUserRequest {
  email?: string;
  fullName?: string;
  password?: string;
  isActive?: boolean;
  roles?: Array<{ role: Role | string; restaurantId: string | null }>;
}

export interface RestaurantDto {
  id: string;
  slug: string;
  name: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  imageUrl: string | null;
  logoUrl: string | null;
  localeDefault: string;
  themeKey: string;
  brandColors: BrandColors | null;
  isActive: boolean;
}

export interface CategoryDto {
  id: string;
  restaurantId: string;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  name: string;
  translations: Array<{ locale: string; name: string }>;
}

/** Shown when a category has no custom image. */
export const DEFAULT_CATEGORY_IMAGE = '/assets/images/default-category.svg';

export function resolveMediaUrl(url: string | null | undefined): string | null {
  if (!url) {
    return null;
  }
  if (url.startsWith('/uploads/')) {
    return `/api/v1/uploads/file/${url.slice('/uploads/'.length)}`;
  }
  return url;
}

export function resolveCategoryImageUrl(url: string | null | undefined): string {
  return resolveMediaUrl(url) || DEFAULT_CATEGORY_IMAGE;
}

export interface MenuItemDto {
  id: string;
  restaurantId: string;
  categoryId: string;
  price: number;
  imageUrl: string | null;
  rating: number;
  isPopular: boolean;
  isAvailable: boolean;
  sortOrder: number;
  name: string;
  description: string | null;
  details: string | null;
  translations: Array<{
    locale: string;
    name: string;
    description: string | null;
    details: string | null;
  }>;
  variants: Array<{
    id: string;
    name: string;
    priceDelta: number;
    sortOrder: number;
  }>;
  optionGroups: Array<{
    id: string;
    name: string;
    minSelect: number;
    maxSelect: number;
    sortOrder: number;
    options: Array<{
      id: string;
      name: string;
      priceDelta: number;
      sortOrder: number;
    }>;
  }>;
}

export interface PublicMenuDto {
  restaurant: RestaurantDto;
  categories: Array<CategoryDto & { items: MenuItemDto[] }>;
}

export interface TableDto {
  id: string;
  restaurantId: string;
  code: string;
  label: string | null;
  isActive: boolean;
}

export interface WaiterCallDto {
  id: string;
  restaurantId: string;
  tableId: string;
  note: string | null;
  status: WaiterCallStatus;
  createdAt: string;
}

export interface CreateOrderItemRequest {
  menuItemId: string;
  quantity: number;
  note?: string;
  optionIds?: string[];
}

export interface CreateOrderRequest {
  restaurantSlug: string;
  tableCode?: string;
  note?: string;
  items: CreateOrderItemRequest[];
}

export interface OrderDto {
  id: string;
  restaurantId: string;
  tableId: string | null;
  status: OrderStatus;
  note: string | null;
  totalAmount: number;
  createdAt: string;
  items: Array<{
    id: string;
    menuItemId: string;
    quantity: number;
    unitPrice: number;
    note: string | null;
    optionIds: string[];
  }>;
}
