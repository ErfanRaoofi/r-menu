import type { OrderDto, RestaurantDto } from '@menu/shared-domain';

export interface OrderFormPopupData {
  restaurant: RestaurantDto;
  order?: OrderDto;
}

export interface OrderFormPopupResult {
  saved: boolean;
  orderId?: string;
}

export interface OrderFormMenuItem {
  id: string;
  name: string;
  price: number;
  isAvailable: boolean;
  translations?: Array<{ locale: string; name: string }>;
}

export interface OrderFormLine {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
}
