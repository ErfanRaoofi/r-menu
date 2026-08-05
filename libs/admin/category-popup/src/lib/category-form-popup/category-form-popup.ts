import { afterNextRender, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AXButtonComponent } from '@acorex/components/button';
import { AXDecoratorModule } from '@acorex/components/decorators';
import { AXBasePageComponent } from '@acorex/components/page';
import { MenuApiClient } from '@menu/shared-api-client';
import {
  DEFAULT_CATEGORY_IMAGE,
  resolveCategoryImageUrl,
} from '@menu/shared-domain';
import type {
  CategoryFormPopupData,
  CategoryFormPopupResult,
  CategoryPopupItem,
} from './category-form-popup.types';

@Component({
  selector: 'menu-category-form-popup',
  standalone: true,
  imports: [FormsModule, AXDecoratorModule, AXButtonComponent],
  templateUrl: './category-form-popup.html',
  styleUrl: './category-form-popup.css',
})
export class CategoryFormPopupComponent
  extends AXBasePageComponent
  implements CategoryFormPopupData
{
  private readonly api = inject(MenuApiClient);

  /** Populated by AXPopupService from `config.data`. */
  restaurantId = '';
  category?: CategoryPopupItem;

  formNameFa = '';
  formNameEn = '';
  formImageUrl = '';
  formSortOrder = 0;
  formIsActive = true;

  readonly imagePreview = signal<string>(DEFAULT_CATEGORY_IMAGE);
  readonly uploadingImage = signal(false);
  readonly saving = signal(false);
  readonly ready = signal(false);

  constructor() {
    super();
    afterNextRender(() => this.hydrateFromData());
  }

  get isEditing() {
    return !!this.category?.id;
  }

  private hydrateFromData() {
    if (this.category) {
      this.formNameFa = this.category.nameFa;
      this.formNameEn = this.category.nameEn;
      this.formImageUrl = this.category.imageUrl || '';
      this.formSortOrder = this.category.sortOrder;
      this.formIsActive = this.category.isActive;
      this.imagePreview.set(resolveCategoryImageUrl(this.category.imageUrl));
    } else {
      this.imagePreview.set(DEFAULT_CATEGORY_IMAGE);
    }
    this.ready.set(true);
  }

  onImageSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    if (!file.type.startsWith('image/')) {
      alert('فقط فایل تصویری مجاز است');
      input.value = '';
      return;
    }

    this.uploadingImage.set(true);
    this.api.uploadImage(file).subscribe({
      next: (res) => {
        this.formImageUrl = res.url;
        this.imagePreview.set(resolveCategoryImageUrl(res.url));
        this.uploadingImage.set(false);
      },
      error: () => {
        this.uploadingImage.set(false);
        alert('آپلود تصویر ناموفق بود');
        input.value = '';
      },
    });
  }

  clearImage() {
    this.formImageUrl = '';
    this.imagePreview.set(DEFAULT_CATEGORY_IMAGE);
  }

  cancel() {
    this.close({ saved: false } satisfies CategoryFormPopupResult);
  }

  save() {
    if (!this.restaurantId || !this.formNameFa.trim() || this.saving()) {
      return;
    }

    const translations = [
      { locale: 'fa-IR', name: this.formNameFa.trim() },
      {
        locale: 'en-US',
        name: (this.formNameEn || this.formNameFa).trim(),
      },
    ];

    this.saving.set(true);
    const editingId = this.category?.id;

    const request$ = editingId
      ? this.api.updateCategory(editingId, {
          imageUrl: this.formImageUrl || null,
          sortOrder: Number(this.formSortOrder) || 0,
          isActive: this.formIsActive,
          translations,
        })
      : this.api.createCategory({
          restaurantId: this.restaurantId,
          imageUrl: this.formImageUrl || undefined,
          sortOrder: Number(this.formSortOrder) || 0,
          translations,
        });

    request$.subscribe({
      next: (res) => {
        this.saving.set(false);
        const categoryId =
          editingId ||
          (res && typeof res === 'object' && 'id' in res
            ? String((res as { id: string }).id)
            : undefined);
        this.close({
          saved: true,
          categoryId,
        } satisfies CategoryFormPopupResult);
      },
      error: () => {
        this.saving.set(false);
        alert(editingId ? 'ویرایش ناموفق بود' : 'ثبت دسته‌بندی ناموفق بود');
      },
    });
  }
}
