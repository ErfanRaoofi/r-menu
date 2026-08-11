import type { AdminUserDto, Role } from '@menu/shared-domain';

export interface RestaurantUserFormRestaurantOption {
  id: string;
  name: string;
}

export interface RestaurantUserFormPopupData {
  /** Current restaurant context (pre-select on create). */
  restaurantId: string;
  restaurantName: string;
  /** All restaurants the actor can assign. */
  restaurants: RestaurantUserFormRestaurantOption[];
  /** When set, form is in edit mode. */
  user?: AdminUserDto;
  /** When true, start in "existing user" assign mode. */
  assignExisting?: boolean;
}

export interface RestaurantUserFormPopupResult {
  saved: boolean;
  userId?: string;
}

export interface RestaurantRoleAssignmentRow {
  restaurantId: string;
  restaurantName: string;
  selected: boolean;
  role: Role.RESTAURANT_ADMIN | Role.STAFF;
}
