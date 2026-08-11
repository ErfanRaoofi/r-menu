import { afterNextRender, Component, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AXButtonComponent } from '@acorex/components/button';
import { AXCheckBoxComponent } from '@acorex/components/check-box';
import { AXDecoratorModule } from '@acorex/components/decorators';
import { AXFormComponent, AXFormModule } from '@acorex/components/form';
import { AXLabelModule } from '@acorex/components/label';
import { AXLoadingComponent } from '@acorex/components/loading';
import { AXNumberBoxModule } from '@acorex/components/number-box';
import { AXBasePageComponent } from '@acorex/components/page';
import { AXTextBoxModule } from '@acorex/components/text-box';
import { ImageUploadFieldComponent } from '@menu/admin-image-crop';
import { MenuApiClient } from '@menu/shared-api-client';
import { resolveCategoryImageUrl } from '@menu/shared-domain';
import type {
  CategoryFormPopupData,
  CategoryFormPopupResult,
  CategoryPopupItem,
} from './category-form-popup.types';

@Component({
  selector: 'menu-category-form-popup',
  standalone: true,
  imports: [
    FormsModule,
    AXDecoratorModule,
    AXButtonComponent,
    AXFormModule,
    AXLabelModule,
    AXTextBoxModule,
    AXNumberBoxModule,
    AXCheckBoxComponent,
    AXLoadingComponent,
    ImageUploadFieldComponent,
  ],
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

  readonly imagePreview = signal<string | null>(null);
  readonly uploadingImage = signal(false);
  readonly saving = signal(false);
  readonly ready = signal(false);

  private readonly formRef = viewChild<AXFormComponent>('formRef');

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
      this.imagePreview.set(
        this.category.imageUrl
          ? resolveCategoryImageUrl(this.category.imageUrl)
          : null,
      );
    } else {
      this.imagePreview.set(null);
    }
    this.ready.set(true);
  }

  onImageUrlChange(url: string) {
    this.formImageUrl = url;
    this.imagePreview.set(resolveCategoryImageUrl(url));
  }

  clearImage() {
    this.formImageUrl = '';
    this.imagePreview.set(null);
  }

  cancel() {
    this.close({ saved: false } satisfies CategoryFormPopupResult);
  }

  handleSave() {
    this.formRef()
      ?.validate()
      .then((valid) => {
        if (valid.result) {
          this.save();
        }
      });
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
