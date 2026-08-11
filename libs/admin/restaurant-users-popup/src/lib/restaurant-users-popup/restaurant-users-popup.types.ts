export interface RestaurantUsersPopupData {
  restaurantId: string;
  restaurantName: string;
}

export interface RestaurantUsersPopupResult {
  changed: boolean;
}

export interface RestaurantUserRow {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  statusLabel: string;
  rolesLabel: string;
  roles: Array<{ role: string; restaurantId: string | null }>;
}
