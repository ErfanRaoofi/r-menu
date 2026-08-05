import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AXButtonComponent } from '@acorex/components/button';
import {
  MenuApiClient,
  AuthService,
  RestaurantContextService,
} from '@menu/shared-api-client';
import { Role, type RestaurantDto } from '@menu/shared-domain';

interface UserRow {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  roles: Array<{ role: string; restaurantId: string | null }>;
}

@Component({
  selector: 'menu-restaurants-page',
  standalone: true,
  imports: [FormsModule, AXButtonComponent],
  templateUrl: './restaurants-page.html',
  styleUrl: './restaurants-page.css',
})
export class RestaurantsPageComponent implements OnInit {
  private readonly api = inject(MenuApiClient);
  private readonly auth = inject(AuthService);
  private readonly restaurantCtx = inject(RestaurantContextService);
  private readonly router = inject(Router);

  readonly Role = Role;
  readonly isSuperAdmin = computed(() => this.restaurantCtx.isSuperAdmin());

  readonly restaurants = signal<RestaurantDto[]>([]);
  readonly selectedRestaurant = signal<RestaurantDto | null>(null);
  readonly users = signal<UserRow[]>([]);
  readonly loading = signal(false);
  readonly showRestaurantForm = signal(false);
  readonly editingRestaurantId = signal<string | null>(null);
  readonly showUserForm = signal(false);
  readonly uploadingImage = signal(false);
  readonly imagePreview = signal<string | null>(null);

  readonly isEditingRestaurant = computed(() => !!this.editingRestaurantId());

  formName = '';
  formSlug = '';
  formAddress = '';
  formLatitude: number | null = null;
  formLongitude: number | null = null;
  formImageUrl = '';

  userFullName = '';
  userEmail = '';
  userPassword = '';
  userRole: Role.RESTAURANT_ADMIN | Role.STAFF = Role.RESTAURANT_ADMIN;

  ngOnInit() {
    if (!this.auth.isAuthenticated()) {
      this.router.navigateByUrl('/login');
      return;
    }
    this.reloadRestaurants();
  }

  reloadRestaurants() {
    this.api.listRestaurants().subscribe({
      next: (list) => {
        const normalized = list.map((r) => ({
          ...r,
          imageUrl: this.resolveImageUrl(r.imageUrl),
        }));
        this.restaurants.set(normalized);
        const selected = this.restaurantCtx.pickRestaurant(normalized);
        this.selectedRestaurant.set(selected);
        if (selected) {
          this.reloadUsers(selected.id);
        } else {
          this.users.set([]);
        }
      },
      error: () => this.router.navigateByUrl('/login'),
    });
  }

  selectRestaurant(restaurant: RestaurantDto) {
    this.restaurantCtx.setSelected(restaurant.id);
    this.selectedRestaurant.set(restaurant);
    this.showUserForm.set(false);
    this.reloadUsers(restaurant.id);
  }

  openRestaurantForm() {
    this.resetRestaurantForm();
    this.editingRestaurantId.set(null);
    this.showRestaurantForm.set(true);
  }

  openEditRestaurant(restaurant: RestaurantDto) {
    this.formName = restaurant.name;
    this.formSlug = restaurant.slug;
    this.formAddress = restaurant.address || '';
    this.formLatitude = restaurant.latitude;
    this.formLongitude = restaurant.longitude;
    this.formImageUrl = restaurant.imageUrl || '';
    this.imagePreview.set(restaurant.imageUrl);
    this.editingRestaurantId.set(restaurant.id);
    this.showRestaurantForm.set(true);
  }

  cancelRestaurantForm() {
    this.showRestaurantForm.set(false);
    this.editingRestaurantId.set(null);
    this.resetRestaurantForm();
  }

  onNameChange(value: string) {
    const previousAuto = this.slugFromName(this.formName);
    this.formName = value;
    if (this.isEditingRestaurant()) {
      return;
    }
    const nextSlug = this.slugFromName(value);
    if (nextSlug && (!this.formSlug || this.formSlug === previousAuto)) {
      this.formSlug = nextSlug;
    }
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
        this.imagePreview.set(res.url);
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
    this.imagePreview.set(null);
  }

  saveRestaurant() {
    if (!this.formName.trim() || !this.formSlug.trim() || this.loading()) {
      return;
    }

    const payload = {
      name: this.formName.trim(),
      address: this.formAddress.trim() || undefined,
      latitude: this.toOptionalNumber(this.formLatitude),
      longitude: this.toOptionalNumber(this.formLongitude),
      imageUrl: this.formImageUrl || undefined,
    };

    const editingId = this.editingRestaurantId();
    this.loading.set(true);

    const request$ = editingId
      ? this.api.updateRestaurant(editingId, {
          ...payload,
          address: this.formAddress.trim() || null,
          latitude: this.toOptionalNumber(this.formLatitude) ?? null,
          longitude: this.toOptionalNumber(this.formLongitude) ?? null,
          imageUrl: this.formImageUrl || null,
        })
      : this.api.createRestaurant({
          ...payload,
          slug: this.formSlug.trim().toLowerCase(),
        });

    request$.subscribe({
      next: (saved) => {
        this.loading.set(false);
        this.showRestaurantForm.set(false);
        this.editingRestaurantId.set(null);
        this.resetRestaurantForm();
        this.restaurantCtx.setSelected(saved.id);
        this.reloadRestaurants();
      },
      error: () => {
        this.loading.set(false);
        alert(
          editingId
            ? 'ویرایش رستوران ناموفق بود'
            : 'ساخت رستوران ناموفق بود. اسلاگ باید یکتا و با حروف کوچک باشد.',
        );
      },
    });
  }

  toggleRestaurantActive(restaurant: RestaurantDto) {
    if (!this.isSuperAdmin()) {
      return;
    }
    this.api
      .updateRestaurant(restaurant.id, { isActive: !restaurant.isActive })
      .subscribe({
        next: () => this.reloadRestaurants(),
        error: () => alert('تغییر وضعیت ناموفق بود'),
      });
  }

  openUserForm() {
    this.userFullName = '';
    this.userEmail = '';
    this.userPassword = '';
    this.userRole = Role.RESTAURANT_ADMIN;
    this.showUserForm.set(true);
  }

  cancelUserForm() {
    this.showUserForm.set(false);
  }

  createUser() {
    const restaurant = this.selectedRestaurant();
    if (
      !restaurant ||
      !this.userFullName.trim() ||
      !this.userEmail.trim() ||
      this.userPassword.length < 6
    ) {
      return;
    }

    this.loading.set(true);
    this.auth
      .register({
        email: this.userEmail.trim(),
        password: this.userPassword,
        fullName: this.userFullName.trim(),
        role: this.userRole,
        restaurantId: restaurant.id,
      })
      .subscribe({
        next: () => {
          this.loading.set(false);
          this.showUserForm.set(false);
          this.reloadUsers(restaurant.id);
        },
        error: () => {
          this.loading.set(false);
          alert('ساخت کاربر ناموفق بود (ایمیل تکراری؟)');
        },
      });
  }

  roleLabel(role: string) {
    switch (role) {
      case Role.SUPER_ADMIN:
        return 'سوپرادمین';
      case Role.RESTAURANT_ADMIN:
        return 'مدیر رستوران';
      case Role.STAFF:
        return 'کارمند';
      default:
        return role;
    }
  }

  mapsLink(restaurant: RestaurantDto) {
    if (restaurant.latitude == null || restaurant.longitude == null) {
      return null;
    }
    return `https://www.google.com/maps?q=${restaurant.latitude},${restaurant.longitude}`;
  }

  private reloadUsers(restaurantId: string) {
    this.api.listUsersByRestaurant(restaurantId).subscribe({
      next: (rows) => {
        this.users.set(
          (rows as UserRow[]).map((u) => ({
            id: u.id,
            email: u.email,
            fullName: u.fullName,
            isActive: u.isActive,
            roles: u.roles || [],
          })),
        );
      },
      error: () => this.users.set([]),
    });
  }

  private resetRestaurantForm() {
    this.formName = '';
    this.formSlug = '';
    this.formAddress = '';
    this.formLatitude = null;
    this.formLongitude = null;
    this.formImageUrl = '';
    this.imagePreview.set(null);
    this.uploadingImage.set(false);
  }

  private toOptionalNumber(value: number | null | undefined) {
    if (value === null || value === undefined || Number.isNaN(Number(value))) {
      return undefined;
    }
    return Number(value);
  }

  private resolveImageUrl(url: string | null | undefined): string | null {
    if (!url) {
      return null;
    }
    if (url.startsWith('/uploads/')) {
      return `/api/v1/uploads/file/${url.slice('/uploads/'.length)}`;
    }
    return url;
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
