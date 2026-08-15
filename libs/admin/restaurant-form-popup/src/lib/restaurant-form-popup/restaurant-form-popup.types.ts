export interface RestaurantFormPopupItem {
  id: string;
  name: string;
  slug: string;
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
  isActive: boolean;
}

/** Assigned onto the popup component via `popupService.open(..., { data })`. */
export interface RestaurantFormPopupData {
  /** When set, popup opens in edit mode. */
  restaurant?: RestaurantFormPopupItem;
}

export interface RestaurantFormPopupResult {
  saved: boolean;
  restaurantId?: string;
}
