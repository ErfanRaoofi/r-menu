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

export const THEME_KEYS = ['one', 'two', 'three'] as const;
export type ThemeKey = (typeof THEME_KEYS)[number];
export const DEFAULT_THEME_KEY: ThemeKey = 'one';

/** Maps legacy classic/modern/night values to current theme keys. */
export function normalizeThemeKey(value?: string | null): ThemeKey {
  switch (value) {
    case 'two':
    case 'modern':
      return 'two';
    case 'three':
    case 'night':
      return 'three';
    case 'one':
    case 'classic':
    default:
      return 'one';
  }
}

export function normalizeLocale(value?: string | null): SupportedLocale {
  return value === 'en-US' ? 'en-US' : DEFAULT_LOCALE;
}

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

export interface SignupRequest {
  email: string;
  password: string;
  fullName: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ForgotPasswordResponse {
  ok: boolean;
  message: string;
  /** Present outside production until email delivery is wired. */
  resetToken?: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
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
  roles?: Array<{ role: Role | string; restaurantId: string | null }>;
}

export interface UpdateAdminUserRequest {
  email?: string;
  fullName?: string;
  password?: string;
  isActive?: boolean;
  roles?: Array<{ role: Role | string; restaurantId: string | null }>;
}

export interface AdminNavMenuDto {
  id: string;
  key: string;
  title: string;
  route: string;
  icon: string;
  sortOrder: number;
  isActive: boolean;
  roles: Role[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateAdminNavMenuRequest {
  key: string;
  title: string;
  route: string;
  icon: string;
  sortOrder?: number;
  isActive?: boolean;
  roles: Array<Role | string>;
}

export interface UpdateAdminNavMenuRequest {
  key?: string;
  title?: string;
  route?: string;
  icon?: string;
  sortOrder?: number;
  isActive?: boolean;
  roles?: Array<Role | string>;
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
  slogan: string | null;
  phoneNumbers: string[];
  mobileNumbers: string[];
  localeDefault: string;
  themeKey: string;
  brandColors: BrandColors | null;
  isActive: boolean;
}

/** Normalize Prisma Json contact lists to string[]. */
export function normalizeStringList(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);
}

/** Top-level menu sections that group categories. */
export enum CategoryGroup {
  RESTAURANT = 'RESTAURANT',
  CAFE = 'CAFE',
  MEAL_DRINKS = 'MEAL_DRINKS',
}

export const CATEGORY_GROUP_ORDER: CategoryGroup[] = [
  CategoryGroup.RESTAURANT,
  CategoryGroup.CAFE,
  CategoryGroup.MEAL_DRINKS,
];

export const CATEGORY_GROUP_LABELS: Record<
  CategoryGroup,
  { fa: string; en: string }
> = {
  [CategoryGroup.RESTAURANT]: {
    fa: 'رستوران (غذاها)',
    en: 'Restaurant (Food)',
  },
  [CategoryGroup.CAFE]: {
    fa: 'کافه (نوشیدنی و دسر)',
    en: 'Cafe (Drinks & Desserts)',
  },
  [CategoryGroup.MEAL_DRINKS]: {
    fa: 'نوشیدنی‌های همراه غذا',
    en: 'Meal Beverages',
  },
};

export function categoryGroupLabel(
  group: CategoryGroup | string,
  locale: string = 'fa-IR',
): string {
  const key = (group in CATEGORY_GROUP_LABELS
    ? group
    : CategoryGroup.RESTAURANT) as CategoryGroup;
  const labels = CATEGORY_GROUP_LABELS[key];
  return locale.startsWith('fa') ? labels.fa : labels.en;
}

export function compareCategoryGroups(
  a: CategoryGroup | string,
  b: CategoryGroup | string,
): number {
  const ai = CATEGORY_GROUP_ORDER.indexOf(a as CategoryGroup);
  const bi = CATEGORY_GROUP_ORDER.indexOf(b as CategoryGroup);
  return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
}

export interface CategoryDto {
  id: string;
  restaurantId: string;
  menuGroup: CategoryGroup;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  name: string;
  translations: Array<{ locale: string; name: string }>;
}

/** Shown when a category has no custom image (fallback). */
export const DEFAULT_CATEGORY_IMAGE = '/assets/images/default-category-foods.png';

/** Default images per menu group when category has no upload. */
export const DEFAULT_CATEGORY_IMAGES: Record<CategoryGroup, string> = {
  [CategoryGroup.RESTAURANT]: '/assets/images/default-category-foods.png',
  [CategoryGroup.CAFE]: '/assets/images/default-category-cafe.png',
  [CategoryGroup.MEAL_DRINKS]: '/assets/images/default-category-drinks.png',
};

export function defaultCategoryImageForGroup(
  group?: CategoryGroup | string | null,
): string {
  if (group && group in DEFAULT_CATEGORY_IMAGES) {
    return DEFAULT_CATEGORY_IMAGES[group as CategoryGroup];
  }
  return DEFAULT_CATEGORY_IMAGES[CategoryGroup.RESTAURANT];
}

export function resolveMediaUrl(url: string | null | undefined): string | null {
  if (!url) {
    return null;
  }
  if (url.startsWith('/uploads/')) {
    return `/api/v1/uploads/file/${url.slice('/uploads/'.length)}`;
  }
  return url;
}

export function resolveCategoryImageUrl(
  url: string | null | undefined,
  menuGroup?: CategoryGroup | string | null,
): string {
  return resolveMediaUrl(url) || defaultCategoryImageForGroup(menuGroup);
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
  table?: {
    id: string;
    code: string;
    label: string | null;
  } | null;
}

export interface CreateOrderItemRequest {
  menuItemId: string;
  quantity: number;
  note?: string;
  optionIds?: string[];
}

export interface CreateOrderRequest {
  restaurantSlug: string;
  /** Omit for takeaway orders. */
  tableCode?: string;
  note?: string;
  items: CreateOrderItemRequest[];
}

export interface UpdateOrderRequest {
  /** Omit or empty for takeaway. */
  tableCode?: string | null;
  note?: string | null;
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
  restaurant?: {
    id: string;
    name: string;
    slug: string;
    logoUrl: string | null;
  };
  table?: {
    id: string;
    code: string;
    label: string | null;
  } | null;
  items: Array<{
    id: string;
    menuItemId: string;
    quantity: number;
    unitPrice: number;
    note: string | null;
    optionIds: string[];
    menuItem?: {
      imageUrl?: string | null;
      translations?: Array<{ locale: string; name: string }>;
    };
  }>;
}
