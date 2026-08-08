import { afterNextRender, Component, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AXUploaderZoneDirective, type AXUploaderFileChangeEvent } from '@acorex/cdk/uploader';
import { AXButtonComponent } from '@acorex/components/button';
import { AXCheckBoxComponent } from '@acorex/components/check-box';
import { AXDecoratorModule } from '@acorex/components/decorators';
import { AXFormComponent, AXFormModule } from '@acorex/components/form';
import { AXLabelModule } from '@acorex/components/label';
import { AXLoadingComponent } from '@acorex/components/loading';
import { AXNumberBoxModule } from '@acorex/components/number-box';
import { AXBasePageComponent } from '@acorex/components/page';
import { AXSelectBoxModule } from '@acorex/components/select-box';
import { AXTextAreaModule } from '@acorex/components/text-area';
import { AXTextBoxModule } from '@acorex/components/text-box';
import { MenuApiClient } from '@menu/shared-api-client';
import type {
  MenuItemFormPopupData,
  MenuItemFormPopupResult,
  MenuItemPopupCategory,
  MenuItemPopupItem,
} from './menu-item-form-popup.types';

@Component({
  selector: 'menu-menu-item-form-popup',
  standalone: true,
  imports: [
    FormsModule,
    AXDecoratorModule,
    AXButtonComponent,
    AXFormModule,
    AXLabelModule,
    AXTextBoxModule,
    AXTextAreaModule,
    AXNumberBoxModule,
    AXSelectBoxModule,
    AXCheckBoxComponent,
    AXLoadingComponent,
    AXUploaderZoneDirective,
  ],
  templateUrl: './menu-item-form-popup.html',
  styleUrl: './menu-item-form-popup.css',
})
export class MenuItemFormPopupComponent
  extends AXBasePageComponent
  implements MenuItemFormPopupData
{
  private readonly api = inject(MenuApiClient);

  /** Populated by AXPopupService from `config.data`. */
  restaurantId = '';
  categories: MenuItemPopupCategory[] = [];
  categoryId?: string;
  item?: MenuItemPopupItem;

  formCategoryId = '';
  formName = '';
  formNameEn = '';
  formDescription = '';
  formDetails = '';
  formPrice = 0;
  formImageUrl = '';
  formRating = 0;
  formIsPopular = false;

  readonly imagePreview = signal<string | null>(null);
  readonly uploadingImage = signal(false);
  readonly saving = signal(false);
  readonly ready = signal(false);

  private readonly formRef = viewChild<AXFormComponent>('formRef');

  constructor() {
    super();
    afterNextRender(() => {
      this.hydrateFromData();
    });
  }

  get isEditing() {
    return !!this.item?.id;
  }

  private hydrateFromData() {
    if (this.item) {
      this.formCategoryId = this.item.categoryId;
      this.formName = this.item.name;
      this.formNameEn = this.item.nameEn;
      this.formDescription = this.item.description || '';
      this.formDetails = this.item.details || '';
      this.formPrice = this.item.price;
      this.formImageUrl = this.item.imageUrl || '';
      this.formRating = this.item.rating;
      this.formIsPopular = this.item.isPopular;
      this.imagePreview.set(this.item.imageUrl);
    } else {
      this.formCategoryId = this.categoryId || '';
    }
    this.ready.set(true);
  }

  onFileChange(event: AXUploaderFileChangeEvent) {
    if (this.uploadingImage()) {
      return;
    }

    const file = event.files?.[0];
    if (!file) {
      return;
    }

    if (!file.type.startsWith('image/')) {
      alert('فقط فایل تصویری مجاز است');
      return;
    }

    this.uploadImageFile(file);
  }

  private uploadImageFile(file: File) {
    this.uploadingImage.set(true);
    this.api.uploadImage(file).subscribe({
      next: (res) => {
        this.formImageUrl = res.url;
        this.imagePreview.set(res.url);
        this.uploadingImage.set(false);
      },
      error: () => {
        this.uploadingImage.set(false);
        alert('آپلود تصویر ناموفق بود');
      },
    });
  }

  clearImage() {
    this.formImageUrl = '';
    this.imagePreview.set(null);
  }

  cancel() {
    this.close({ saved: false } satisfies MenuItemFormPopupResult);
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
    if (
      !this.restaurantId ||
      !this.formCategoryId ||
      !this.formName.trim() ||
      this.saving()
    ) {
      return;
    }

    const translations = [
      {
        locale: 'fa-IR',
        name: this.formName.trim(),
        description: this.formDescription || undefined,
        details: this.formDetails || undefined,
      },
      {
        locale: 'en-US',
        name: (this.formNameEn || this.formName).trim(),
        description: this.formDescription || undefined,
        details: this.formDetails || undefined,
      },
    ];

    this.saving.set(true);
    const editingId = this.item?.id;
    const imageUrl = this.formImageUrl.trim()
      ? this.formImageUrl.trim()
      : editingId
        ? null
        : undefined;

    const request$ = editingId
      ? this.api.updateItem(editingId, {
          categoryId: this.formCategoryId,
          price: Number(this.formPrice) || 0,
          imageUrl,
          rating: Number(this.formRating) || 0,
          isPopular: this.formIsPopular,
          translations,
        })
      : this.api.createItem({
          restaurantId: this.restaurantId,
          categoryId: this.formCategoryId,
          price: Number(this.formPrice) || 0,
          imageUrl,
          rating: Number(this.formRating) || 0,
          isPopular: this.formIsPopular,
          translations,
        });

    request$.subscribe({
      next: (res) => {
        this.saving.set(false);
        const itemId =
          editingId ||
          (res && typeof res === 'object' && 'id' in res
            ? String((res as { id: string }).id)
            : undefined);
        this.close({
          saved: true,
          itemId,
        } satisfies MenuItemFormPopupResult);
      },
      error: () => {
        this.saving.set(false);
        alert(editingId ? 'ویرایش ناموفق بود' : 'ثبت آیتم ناموفق بود');
      },
    });
  }
}
