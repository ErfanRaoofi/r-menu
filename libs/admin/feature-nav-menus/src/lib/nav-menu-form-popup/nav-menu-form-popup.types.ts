import type { AdminNavMenuDto } from '@menu/shared-domain';

export interface NavMenuFormPopupData {
  menu?: AdminNavMenuDto;
  createMode?: boolean;
}

export interface NavMenuFormPopupResult {
  saved: boolean;
  menuId?: string;
}
