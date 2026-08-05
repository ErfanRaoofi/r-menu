export interface CategoryPopupItem {
  id: string;
  nameFa: string;
  nameEn: string;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
}

/** Assigned onto the popup component via `popupService.open(..., { data })`. */
export interface CategoryFormPopupData {
  restaurantId: string;
  category?: CategoryPopupItem;
}

export interface CategoryFormPopupResult {
  saved: boolean;
  categoryId?: string;
}
