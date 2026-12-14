export interface GuestCopy {
  brandFallback: string;
  orderStatus: string;
  table: string;
  settings: string;
  callWaiter: string;
  callWaiterForTable: (table: string) => string;
  waiterCalling: string;
  cart: string;
  display: string;
  language: string;
  colorTheme: string;
  lightMode: string;
  darkMode: string;
  waiterCalled: string;
  waiterCalledForTable: (table: string) => string;
  waiterError: string;
  restaurantInfo: string;
  address: string;
  phone: string;
  mobile: string;
  openMap: string;
  close: string;
  themeOne: string;
  themeTwo: string;
  themeThree: string;
  contacts: string;
  digitalMenu: string;
  searchPlaceholder: string;
  categories: string;
  chefPicks: string;
  popular: string;
  soldOut: string;
  nothingFound: string;
  tryDifferent: string;
  yourCart: string;
  cartEmpty: string;
  cartEmptyHint: string;
  total: string;
  placing: string;
  placeOrder: string;
  addToCart: string;
  price: string;
  free: string;
  addedToCart: string;
  orderFailed: string;
  menuUnavailable: string;
  tryAgain: string;
  preparingMenu: string;
  viewMenu: string;
  variants: string;
  details: string;
  clearSearch: string;
  browseMenu: string;
  removeItem: string;
  loadingOrder: string;
  itemsInOrder: string;
  backToMenu: string;
  orderNotFound: string;
  orderNotFoundHint: string;
  orderId: string;
  placedAt: string;
  call: string;
  selectTable: string;
  selectTableHint: string;
  changeTable: string;
  noTables: string;
  trackOrder: string;
  myOrder: string;
  restaurant: string;
  confirmTableAndOrder: string;
  tableRequired: string;
  takeaway: string;
  orderTakeaway: string;
  selectFulfillmentHint: string;
  confirmTakeawayAndOrder: string;
  itemCount: (n: number) => string;
  pickAtLeast: (min: number, name: string) => string;
  status: Record<string, string>;
}

const FA: GuestCopy = {
  brandFallback: 'منوی خوان',
  orderStatus: 'وضعیت سفارش',
  table: 'میز',
  settings: 'تنظیمات',
  callWaiter: 'فراخوانی گارسون',
  callWaiterForTable: (table) => `گارسون · میز ${table}`,
  waiterCalling: 'در حال فراخوانی…',
  cart: 'سبد خرید',
  display: 'نمایش',
  language: 'زبان',
  colorTheme: 'تم رنگی',
  lightMode: 'حالت روشن',
  darkMode: 'حالت تیره',
  waiterCalled: 'گارسون فراخوانی شد',
  waiterCalledForTable: (table) => `میز ${table} گارسون را صدا زد`,
  waiterError: 'خطا در فراخوانی گارسون',
  restaurantInfo: 'درباره رستوران',
  address: 'آدرس',
  phone: 'تلفن',
  mobile: 'موبایل',
  openMap: 'مشاهده روی نقشه',
  close: 'بستن',
  themeOne: 'کلاسیک',
  themeTwo: 'مدرن',
  themeThree: 'شب',
  contacts: 'راه‌های ارتباطی',
  digitalMenu: 'منوی دیجیتال',
  searchPlaceholder: 'جستجو در منو',
  categories: 'دسته‌بندی‌ها',
  chefPicks: 'پیشنهاد سرآشپز',
  popular: 'پرفروش',
  soldOut: 'ناموجود',
  nothingFound: 'چیزی پیدا نشد',
  tryDifferent: 'عبارت دیگری را امتحان کنید.',
  yourCart: 'سبد شما',
  cartEmpty: 'سبد خالی است',
  cartEmptyHint: 'غذای مورد علاقه‌تان را از منو اضافه کنید.',
  total: 'مجموع',
  placing: 'در حال ثبت...',
  placeOrder: 'ثبت سفارش',
  addToCart: 'افزودن به سبد',
  price: 'قیمت',
  free: 'رایگان',
  addedToCart: 'به سبد اضافه شد',
  orderFailed: 'ثبت سفارش ناموفق بود',
  menuUnavailable: 'منو در دسترس نیست',
  tryAgain: 'تلاش دوباره',
  preparingMenu: 'در حال آماده‌سازی منو...',
  viewMenu: 'مشاهده منو',
  variants: 'انواع',
  details: 'جزئیات',
  clearSearch: 'پاک کردن جستجو',
  browseMenu: 'مرور منو',
  removeItem: 'حذف',
  loadingOrder: 'در حال دریافت وضعیت...',
  itemsInOrder: 'آیتم در این سفارش',
  backToMenu: 'بازگشت به منو',
  orderNotFound: 'سفارش پیدا نشد',
  orderNotFoundHint: 'این سفارش در دسترس نیست یا لینک اشتباه است.',
  orderId: 'شماره سفارش',
  placedAt: 'زمان ثبت',
  call: 'تماس',
  selectTable: 'انتخاب میز',
  selectTableHint: 'برای ثبت سفارش، شماره میز را انتخاب کنید.',
  changeTable: 'تغییر میز',
  noTables: 'میز فعالی تعریف نشده است.',
  trackOrder: 'پیگیری سفارش',
  myOrder: 'سفارش من',
  restaurant: 'رستوران',
  confirmTableAndOrder: 'تأیید میز و ثبت سفارش',
  tableRequired: 'میز یا بیرون‌بر را انتخاب کنید',
  takeaway: 'بیرون‌بر',
  orderTakeaway: 'سفارش بیرون‌بر',
  selectFulfillmentHint:
    'شماره میز را انتخاب کنید یا سفارش را به‌صورت بیرون‌بر ثبت کنید.',
  confirmTakeawayAndOrder: 'ثبت سفارش بیرون‌بر',
  itemCount: (n) => `${n} آیتم`,
  pickAtLeast: (min, name) => `حداقل ${min} گزینه برای «${name}» انتخاب کنید`,
  status: {
    DRAFT: 'پیش‌نویس',
    SUBMITTED: 'ثبت شد',
    PREPARING: 'در حال آماده‌سازی',
    READY: 'آماده تحویل',
    SERVED: 'سرو شد',
    CANCELLED: 'لغو شد',
  },
};

const EN: GuestCopy = {
  brandFallback: 'Khwan menu',
  orderStatus: 'Order status',
  table: 'Table',
  settings: 'Settings',
  callWaiter: 'Call waiter',
  callWaiterForTable: (table) => `Waiter · Table ${table}`,
  waiterCalling: 'Calling…',
  cart: 'Cart',
  display: 'Display',
  language: 'Language',
  colorTheme: 'Color theme',
  lightMode: 'Light mode',
  darkMode: 'Dark mode',
  waiterCalled: 'Waiter has been called',
  waiterCalledForTable: (table) => `Table ${table} called the waiter`,
  waiterError: 'Could not call waiter',
  restaurantInfo: 'About the restaurant',
  address: 'Address',
  phone: 'Phone',
  mobile: 'Mobile',
  openMap: 'View on map',
  close: 'Close',
  themeOne: 'Classic',
  themeTwo: 'Modern',
  themeThree: 'Night',
  contacts: 'Contact',
  digitalMenu: 'Digital menu',
  searchPlaceholder: 'Search the menu',
  categories: 'Categories',
  chefPicks: 'Chef picks',
  popular: 'Popular',
  soldOut: 'Sold out',
  nothingFound: 'Nothing found',
  tryDifferent: 'Try a different search.',
  yourCart: 'Your cart',
  cartEmpty: 'Cart is empty',
  cartEmptyHint: 'Add a dish from the menu to get started.',
  total: 'Total',
  placing: 'Placing...',
  placeOrder: 'Place order',
  addToCart: 'Add to cart',
  price: 'Price',
  free: 'Free',
  addedToCart: 'Added to cart',
  orderFailed: 'Order failed',
  menuUnavailable: 'Menu unavailable',
  tryAgain: 'Try again',
  preparingMenu: 'Preparing the menu...',
  viewMenu: 'View menu',
  variants: 'Options',
  details: 'Details',
  clearSearch: 'Clear search',
  browseMenu: 'Browse menu',
  removeItem: 'Remove',
  loadingOrder: 'Loading order...',
  itemsInOrder: 'items in this order',
  backToMenu: 'Back to menu',
  orderNotFound: 'Order not found',
  orderNotFoundHint: 'This order is unavailable or the link is wrong.',
  orderId: 'Order number',
  placedAt: 'Placed at',
  call: 'Call',
  selectTable: 'Select table',
  selectTableHint: 'Choose your table number before placing the order.',
  changeTable: 'Change table',
  noTables: 'No active tables are available.',
  trackOrder: 'Track order',
  myOrder: 'My order',
  restaurant: 'Restaurant',
  confirmTableAndOrder: 'Confirm table & place order',
  tableRequired: 'Select a table or takeaway',
  takeaway: 'Takeaway',
  orderTakeaway: 'Takeaway order',
  selectFulfillmentHint:
    'Choose your table number, or place the order as takeaway.',
  confirmTakeawayAndOrder: 'Place takeaway order',
  itemCount: (n) => `${n} items`,
  pickAtLeast: (min, name) => `Pick at least ${min} for ${name}`,
  status: {
    DRAFT: 'Draft',
    SUBMITTED: 'Submitted',
    PREPARING: 'Preparing',
    READY: 'Ready',
    SERVED: 'Served',
    CANCELLED: 'Cancelled',
  },
};

export function guestCopy(locale: string): GuestCopy {
  return locale.toLowerCase().startsWith('fa') ? FA : EN;
}
