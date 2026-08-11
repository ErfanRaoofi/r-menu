import { afterNextRender, Component, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AXButtonComponent } from '@acorex/components/button';
import { AXCheckBoxComponent } from '@acorex/components/check-box';
import { AXDecoratorModule } from '@acorex/components/decorators';
import { AXFormComponent, AXFormModule } from '@acorex/components/form';
import { AXLabelModule } from '@acorex/components/label';
import { AXBasePageComponent } from '@acorex/components/page';
import { AXPasswordBoxComponent } from '@acorex/components/password-box';
import { AXSelectBoxModule } from '@acorex/components/select-box';
import { AXTextBoxModule } from '@acorex/components/text-box';
import { MenuApiClient } from '@menu/shared-api-client';
import { Role, type AdminUserDto } from '@menu/shared-domain';
import { firstValueFrom } from 'rxjs';
import type {
  RestaurantRoleAssignmentRow,
  RestaurantUserFormPopupData,
  RestaurantUserFormPopupResult,
} from './restaurant-user-form-popup.types';

@Component({
  selector: 'menu-restaurant-user-form-popup',
  standalone: true,
  imports: [
    FormsModule,
    AXDecoratorModule,
    AXButtonComponent,
    AXFormModule,
    AXLabelModule,
    AXTextBoxModule,
    AXPasswordBoxComponent,
    AXSelectBoxModule,
    AXCheckBoxComponent,
  ],
  templateUrl: './restaurant-user-form-popup.html',
  styleUrl: './restaurant-user-form-popup.css',
})
export class RestaurantUserFormPopupComponent
  extends AXBasePageComponent
  implements RestaurantUserFormPopupData
{
  private readonly api = inject(MenuApiClient);

  /** Populated by AXPopupService from `config.data`. */
  restaurantId = '';
  restaurantName = '';
  restaurants: RestaurantUserFormPopupData['restaurants'] = [];
  user?: AdminUserDto;
  assignExisting = false;

  formFullName = '';
  formEmail = '';
  formPassword = '';
  formIsActive = true;
  formMode: 'create' | 'assign' = 'create';

  readonly Role = Role;
  readonly ready = signal(false);
  readonly saving = signal(false);
  readonly lookingUp = signal(false);
  readonly lookupMessage = signal<string | null>(null);
  readonly existingUser = signal<AdminUserDto | null>(null);
  readonly roleRows = signal<RestaurantRoleAssignmentRow[]>([]);

  readonly roleOptions = [
    { id: Role.RESTAURANT_ADMIN, name: 'مدیر رستوران' },
    { id: Role.STAFF, name: 'کارمند' },
  ];

  private readonly formRef = viewChild<AXFormComponent>('formRef');

  constructor() {
    super();
    afterNextRender(() => this.hydrateFromData());
  }

  get isEditing() {
    return !!this.user?.id;
  }

  get titleHint() {
    if (this.isEditing) {
      return 'ویرایش اطلاعات کاربر و نقش‌های رستوران';
    }
    if (this.formMode === 'assign') {
      return 'افزودن کاربر موجود به یک یا چند رستوران';
    }
    return 'ایجاد کاربر جدید و تخصیص به رستوران‌ها';
  }

  private hydrateFromData() {
    this.formMode = this.assignExisting ? 'assign' : 'create';

    if (this.user) {
      this.formFullName = this.user.fullName;
      this.formEmail = this.user.email;
      this.formIsActive = this.user.isActive;
      this.formPassword = '';
      this.existingUser.set(this.user);
    }

    const roleByRestaurant = new Map<string, Role.RESTAURANT_ADMIN | Role.STAFF>();
    for (const role of this.user?.roles || []) {
      if (
        role.restaurantId &&
        (role.role === Role.RESTAURANT_ADMIN || role.role === Role.STAFF)
      ) {
        roleByRestaurant.set(
          role.restaurantId,
          role.role as Role.RESTAURANT_ADMIN | Role.STAFF,
        );
      }
    }

    const rows: RestaurantRoleAssignmentRow[] = (this.restaurants || []).map(
      (r) => {
        const existingRole = roleByRestaurant.get(r.id);
        const selected =
          !!existingRole || (!this.user && r.id === this.restaurantId);
        return {
          restaurantId: r.id,
          restaurantName: r.name,
          selected,
          role: existingRole || Role.RESTAURANT_ADMIN,
        };
      },
    );

    // Ensure current restaurant is present even if not in list.
    if (
      this.restaurantId &&
      !rows.some((r) => r.restaurantId === this.restaurantId)
    ) {
      rows.unshift({
        restaurantId: this.restaurantId,
        restaurantName: this.restaurantName || this.restaurantId,
        selected: true,
        role: roleByRestaurant.get(this.restaurantId) || Role.RESTAURANT_ADMIN,
      });
    }

    this.roleRows.set(rows);
    this.ready.set(true);
  }

  setMode(mode: 'create' | 'assign') {
    if (this.isEditing) {
      return;
    }
    this.formMode = mode;
    this.lookupMessage.set(null);
    this.existingUser.set(null);
    if (mode === 'create') {
      this.formFullName = '';
      this.formEmail = '';
      this.formPassword = '';
      this.formIsActive = true;
    }
  }

  async lookupExistingUser() {
    const email = this.formEmail.trim();
    if (!email || this.lookingUp()) {
      return;
    }

    this.lookingUp.set(true);
    this.lookupMessage.set(null);
    try {
      const found = await firstValueFrom(this.api.lookupUserByEmail(email));
      if (!found) {
        this.existingUser.set(null);
        this.lookupMessage.set('کاربری با این ایمیل پیدا نشد.');
        return;
      }
      this.existingUser.set(found);
      this.formFullName = found.fullName;
      this.formIsActive = found.isActive;
      this.lookupMessage.set(`کاربر پیدا شد: ${found.fullName}`);

      const roleByRestaurant = new Map(
        (found.roles || [])
          .filter((r) => r.restaurantId)
          .map((r) => [r.restaurantId as string, r.role]),
      );
      this.roleRows.update((rows) =>
        rows.map((row) => {
          const role = roleByRestaurant.get(row.restaurantId);
          if (role === Role.RESTAURANT_ADMIN || role === Role.STAFF) {
            return { ...row, selected: true, role };
          }
          return row;
        }),
      );
    } catch {
      this.lookupMessage.set('جستجوی کاربر ناموفق بود.');
    } finally {
      this.lookingUp.set(false);
    }
  }

  toggleRestaurant(restaurantId: string, selected: boolean) {
    this.roleRows.update((rows) =>
      rows.map((row) =>
        row.restaurantId === restaurantId ? { ...row, selected } : row,
      ),
    );
  }

  setRestaurantRole(
    restaurantId: string,
    role: Role.RESTAURANT_ADMIN | Role.STAFF,
  ) {
    this.roleRows.update((rows) =>
      rows.map((row) =>
        row.restaurantId === restaurantId ? { ...row, role } : row,
      ),
    );
  }

  async save() {
    if (this.saving()) {
      return;
    }

    const form = this.formRef();
    if (form) {
      const validity = await form.validate();
      if (!validity.result) {
        return;
      }
    }

    const selectedRoles = this.roleRows()
      .filter((r) => r.selected)
      .map((r) => ({
        role: r.role,
        restaurantId: r.restaurantId,
      }));

    if (!selectedRoles.length) {
      alert('حداقل یک رستوران را انتخاب کنید.');
      return;
    }

    this.saving.set(true);
    try {
      if (this.isEditing && this.user) {
        const body: {
          email: string;
          fullName: string;
          isActive: boolean;
          password?: string;
          roles: typeof selectedRoles;
        } = {
          email: this.formEmail.trim(),
          fullName: this.formFullName.trim(),
          isActive: this.formIsActive,
          roles: selectedRoles,
        };
        if (this.formPassword.trim().length >= 6) {
          body.password = this.formPassword.trim();
        }
        const updated = await firstValueFrom(
          this.api.updateUser(this.user.id, body),
        );
        this.close({
          saved: true,
          userId: updated.id,
        } satisfies RestaurantUserFormPopupResult);
        return;
      }

      if (this.formMode === 'assign') {
        let target = this.existingUser();
        if (!target) {
          target = await firstValueFrom(
            this.api.lookupUserByEmail(this.formEmail.trim()),
          );
        }
        if (!target) {
          alert('ابتدا کاربر موجود را با ایمیل پیدا کنید.');
          return;
        }

        // Keep roles outside manageable restaurants by merging via assign endpoint,
        // then update profile fields if needed.
        const assigned = await firstValueFrom(
          this.api.assignUserRoles(target.id, selectedRoles),
        );
        await firstValueFrom(
          this.api.updateUser(target.id, {
            fullName: this.formFullName.trim() || assigned.fullName,
            isActive: this.formIsActive,
            ...(this.formPassword.trim().length >= 6
              ? { password: this.formPassword.trim() }
              : {}),
          }),
        );
        this.close({
          saved: true,
          userId: target.id,
        } satisfies RestaurantUserFormPopupResult);
        return;
      }

      const created = await firstValueFrom(
        this.api.createUser({
          email: this.formEmail.trim(),
          password: this.formPassword,
          fullName: this.formFullName.trim(),
          isActive: this.formIsActive,
          roles: selectedRoles,
        }),
      );
      this.close({
        saved: true,
        userId: created.id,
      } satisfies RestaurantUserFormPopupResult);
    } catch (err: unknown) {
      const status =
        err && typeof err === 'object' && 'status' in err
          ? (err as { status?: number }).status
          : undefined;
      if (status === 409) {
        alert('این ایمیل قبلاً ثبت شده است. از حالت «کاربر موجود» استفاده کنید.');
      } else {
        alert('ذخیره کاربر ناموفق بود.');
      }
    } finally {
      this.saving.set(false);
    }
  }

  cancel() {
    this.close({ saved: false } satisfies RestaurantUserFormPopupResult);
  }
}
