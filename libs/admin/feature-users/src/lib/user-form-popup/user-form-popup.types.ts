export interface UserFormRestaurantOption {
  id: string;
  name: string;
}

export interface UserFormPopupData {
  restaurants: UserFormRestaurantOption[];
  user?: import('@menu/shared-domain').AdminUserDto;
  createMode?: boolean;
}

export interface UserFormPopupResult {
  saved: boolean;
  userId?: string;
}

export interface UserOrgRoleRow {
  restaurantId: string;
  restaurantName: string;
  selected: boolean;
  role: 'RESTAURANT_ADMIN' | 'STAFF';
}
