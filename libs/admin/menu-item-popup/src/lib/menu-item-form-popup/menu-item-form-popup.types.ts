export interface MenuItemPopupCategory {
  id: string;
  name: string;
}

export interface MenuItemPopupItem {
  id: string;
  categoryId: string;
  name: string;
  nameEn: string;
  description: string | null;
  details: string | null;
  price: number;
  imageUrl: string | null;
  rating: number;
  isPopular: boolean;
}

/** Assigned onto the popup component via `popupService.open(..., { data })`. */
export interface MenuItemFormPopupData {
  restaurantId: string;
  categories: MenuItemPopupCategory[];
  /** Pre-selected category when opening from a category tab. */
  categoryId?: string;
  /** When set, popup opens in edit mode. */
  item?: MenuItemPopupItem;
}

export interface MenuItemFormPopupResult {
  saved: boolean;
  itemId?: string;
}
