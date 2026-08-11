import { afterNextRender, Component, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AXButtonComponent } from '@acorex/components/button';
import { AXDecoratorModule } from '@acorex/components/decorators';
import { AXFormComponent, AXFormModule } from '@acorex/components/form';
import { AXLabelModule } from '@acorex/components/label';
import { AXLoadingComponent } from '@acorex/components/loading';
import {
  AXMapComponent,
  AXMapModule,
  type AXMapMarker,
} from '@acorex/components/map';
import { AXNumberBoxModule } from '@acorex/components/number-box';
import { AXBasePageComponent } from '@acorex/components/page';
import { AXTextAreaModule } from '@acorex/components/text-area';
import { AXTextBoxModule } from '@acorex/components/text-box';
import { ImageUploadFieldComponent } from '@menu/admin-image-crop';
import { MenuApiClient } from '@menu/shared-api-client';
import type {
  RestaurantFormPopupData,
  RestaurantFormPopupItem,
  RestaurantFormPopupResult,
} from './restaurant-form-popup.types';

const DEFAULT_LAT = 35.6892;
const DEFAULT_LNG = 51.389;

@Component({
  selector: 'menu-restaurant-form-popup',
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
    AXLoadingComponent,
    AXMapModule,
    ImageUploadFieldComponent,
  ],
  templateUrl: './restaurant-form-popup.html',
  styleUrl: './restaurant-form-popup.css',
})
export class RestaurantFormPopupComponent
  extends AXBasePageComponent
  implements RestaurantFormPopupData
{
  private readonly api = inject(MenuApiClient);

  /** Populated by AXPopupService from `config.data`. */
  restaurant?: RestaurantFormPopupItem;

  formName = '';
  formSlug = '';
  formAddress = '';
  formLatitude: number | null = null;
  formLongitude: number | null = null;
  formImageUrl = '';
  formLogoUrl = '';

  readonly imagePreview = signal<string | null>(null);
  readonly logoPreview = signal<string | null>(null);
  readonly uploadingImage = signal(false);
  readonly uploadingLogo = signal(false);
  readonly saving = signal(false);
  readonly ready = signal(false);

  readonly mapLatitude = signal(DEFAULT_LAT);
  readonly mapLongitude = signal(DEFAULT_LNG);
  readonly mapZoom = signal(13);
  readonly mapMarkers = signal<AXMapMarker[]>([]);

  private readonly formRef = viewChild<AXFormComponent>('formRef');
  private readonly mapRef = viewChild<AXMapComponent>('restaurantMap');
  private slugTouched = false;
  private syncingFromMap = false;
  private replacingMarker = false;

  constructor() {
    super();
    afterNextRender(() => this.hydrateFromData());
  }

  get isEditing() {
    return !!this.restaurant?.id;
  }

  get busyUploading() {
    return this.uploadingImage() || this.uploadingLogo();
  }

  private hydrateFromData() {
    if (this.restaurant) {
      this.formName = this.restaurant.name;
      this.formSlug = this.restaurant.slug;
      this.formAddress = this.restaurant.address || '';
      this.formLatitude = this.restaurant.latitude;
      this.formLongitude = this.restaurant.longitude;
      this.formImageUrl = this.restaurant.imageUrl || '';
      this.formLogoUrl = this.restaurant.logoUrl || '';
      this.imagePreview.set(this.restaurant.imageUrl || null);
      this.logoPreview.set(this.restaurant.logoUrl || null);
      this.slugTouched = true;
      this.applyCoordsToMap(this.restaurant.latitude, this.restaurant.longitude, true);
    } else {
      this.applyCoordsToMap(DEFAULT_LAT, DEFAULT_LNG, false);
    }
    this.ready.set(true);
  }

  onNameChange(value: string) {
    const previousAuto = this.slugFromName(this.formName);
    this.formName = value;
    if (this.isEditing || this.slugTouched) {
      return;
    }
    const nextSlug = this.slugFromName(value);
    if (nextSlug && (!this.formSlug || this.formSlug === previousAuto)) {
      this.formSlug = nextSlug;
    }
  }

  onSlugChange(value: string) {
    this.formSlug = value;
    this.slugTouched = true;
  }

  onLatitudeChange(value: number | null) {
    this.formLatitude = value;
    if (this.syncingFromMap) {
      return;
    }
    this.applyCoordsToMap(value, this.formLongitude, value != null && this.formLongitude != null);
  }

  onLongitudeChange(value: number | null) {
    this.formLongitude = value;
    if (this.syncingFromMap) {
      return;
    }
    this.applyCoordsToMap(this.formLatitude, value, this.formLatitude != null && value != null);
  }

  onMapMarkerAdded(marker: AXMapMarker) {
    this.replaceRestaurantMarker(marker);
  }

  onMapMarkersChanged(markers: AXMapMarker[]) {
    if (this.syncingFromMap || this.replacingMarker) {
      return;
    }
    if (!markers.length) {
      this.syncingFromMap = true;
      this.formLatitude = null;
      this.formLongitude = null;
      this.mapMarkers.set([]);
      this.syncingFromMap = false;
      return;
    }
    this.replaceRestaurantMarker(markers[markers.length - 1]);
  }

  onLocationFound(marker: AXMapMarker) {
    this.replaceRestaurantMarker(marker);
  }

  clearLocation() {
    this.syncingFromMap = true;
    this.formLatitude = null;
    this.formLongitude = null;
    this.mapMarkers.set([]);
    this.mapRef()?.removeMarker();
    this.syncingFromMap = false;
  }

  onCoverUrlChange(url: string) {
    this.formImageUrl = url;
    this.imagePreview.set(url);
  }

  clearCoverImage() {
    this.formImageUrl = '';
    this.imagePreview.set(null);
  }

  onLogoUrlChange(url: string) {
    this.formLogoUrl = url;
    this.logoPreview.set(url);
  }

  clearLogoImage() {
    this.formLogoUrl = '';
    this.logoPreview.set(null);
  }

  cancel() {
    this.close({ saved: false } satisfies RestaurantFormPopupResult);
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
    if (!this.formName.trim() || !this.formSlug.trim() || this.saving()) {
      return;
    }

    const slug = this.formSlug.trim().toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      alert('اسلاگ باید فقط حروف کوچک، عدد و خط تیره باشد.');
      return;
    }

    this.saving.set(true);
    const editingId = this.restaurant?.id;
    const trimmedImage = this.formImageUrl.trim();
    const trimmedLogo = this.formLogoUrl.trim();

    const request$ = editingId
      ? this.api.updateRestaurant(editingId, {
          name: this.formName.trim(),
          address: this.formAddress.trim() || null,
          latitude: this.toOptionalNumber(this.formLatitude) ?? null,
          longitude: this.toOptionalNumber(this.formLongitude) ?? null,
          imageUrl: trimmedImage || null,
          logoUrl: trimmedLogo || null,
        })
      : this.api.createRestaurant({
          name: this.formName.trim(),
          slug,
          address: this.formAddress.trim() || undefined,
          latitude: this.toOptionalNumber(this.formLatitude),
          longitude: this.toOptionalNumber(this.formLongitude),
          imageUrl: trimmedImage || undefined,
          logoUrl: trimmedLogo || undefined,
        });

    request$.subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.close({
          saved: true,
          restaurantId: saved.id,
        } satisfies RestaurantFormPopupResult);
      },
      error: () => {
        this.saving.set(false);
        alert(
          editingId
            ? 'ویرایش رستوران ناموفق بود'
            : 'ساخت رستوران ناموفق بود. اسلاگ باید یکتا و با حروف کوچک باشد.',
        );
      },
    });
  }

  private replaceRestaurantMarker(marker: AXMapMarker) {
    const next = this.toRestaurantMarker(marker);
    this.replacingMarker = true;
    this.syncingFromMap = true;

    this.mapRef()?.removeMarker();
    void this.mapRef()?.addMarker(next, false);
    this.mapMarkers.set([next]);

    this.formLatitude = Number(next.latitude.toFixed(6));
    this.formLongitude = Number(next.longitude.toFixed(6));
    this.mapLatitude.set(next.latitude);
    this.mapLongitude.set(next.longitude);

    this.syncingFromMap = false;
    this.replacingMarker = false;
  }

  private toRestaurantMarker(marker: AXMapMarker): AXMapMarker {
    return {
      id: 'restaurant-location',
      latitude: marker.latitude,
      longitude: marker.longitude,
      title: this.formName || 'موقعیت رستوران',
    };
  }

  private applyCoordsToMap(
    latitude: number | null | undefined,
    longitude: number | null | undefined,
    placeMarker: boolean,
  ) {
    const lat = this.toOptionalNumber(latitude) ?? DEFAULT_LAT;
    const lng = this.toOptionalNumber(longitude) ?? DEFAULT_LNG;
    this.mapLatitude.set(lat);
    this.mapLongitude.set(lng);

    if (placeMarker && latitude != null && longitude != null) {
      const next = this.toRestaurantMarker({ latitude: lat, longitude: lng });
      this.replacingMarker = true;
      this.mapRef()?.removeMarker();
      void this.mapRef()?.addMarker(next, false);
      this.mapMarkers.set([next]);
      this.replacingMarker = false;
    } else if (!placeMarker) {
      this.mapMarkers.set([]);
      this.mapRef()?.removeMarker();
    }
  }

  private toOptionalNumber(value: number | null | undefined) {
    if (value === null || value === undefined || Number.isNaN(Number(value))) {
      return undefined;
    }
    return Number(value);
  }

  private slugFromName(name: string) {
    return name
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  }
}
