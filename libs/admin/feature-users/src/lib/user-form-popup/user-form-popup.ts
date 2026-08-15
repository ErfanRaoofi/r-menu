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
import { AuthService, MenuApiClient } from '@menu/shared-api-client';
import { Role, type AdminUserDto } from '@menu/shared-domain';
import type {
  UserFormPopupData,
  UserFormPopupResult,
  UserOrgRoleRow,
} from './user-form-popup.types';

@Component({
  selector: 'menu-user-form-popup',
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
  templateUrl: './user-form-popup.html',
  styleUrl: './user-form-popup.css',
})
export class UserFormPopupComponent
  extends AXBasePageComponent
  implements UserFormPopupData
{
  private readonly api = inject(MenuApiClient);
  private readonly auth = inject(AuthService);

  restaurants: UserFormPopupData['restaurants'] = [];
  user?: AdminUserDto;
  createMode = false;

  formFullName = '';
  formEmail = '';
  formPassword = '';
  formIsActive = true;
  formIsSuperAdmin = false;

  readonly Role = Role;
  readonly ready = signal(false);
  readonly saving = signal(false);
  readonly orgRows = signal<UserOrgRoleRow[]>([]);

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

  get isSuperAdminActor() {
    return this.auth.isSuperAdmin();
  }

  private hydrateFromData() {
    if (this.user) {
      this.formFullName = this.user.fullName;
      this.formEmail = this.user.email;
      this.formIsActive = this.user.isActive;
      this.formPassword = '';
      this.formIsSuperAdmin = this.user.roles.some(
        (r) => r.role === Role.SUPER_ADMIN,
      );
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

    this.orgRows.set(
      (this.restaurants || []).map((r) => {
        const existing = roleByRestaurant.get(r.id);
        return {
          restaurantId: r.id,
          restaurantName: r.name,
          selected: !!existing,
          role: existing || Role.STAFF,
        };
      }),
    );

    this.ready.set(true);
  }

  toggleOrg(index: number, selected: boolean) {
    this.orgRows.update((rows) =>
      rows.map((row, i) => (i === index ? { ...row, selected } : row)),
    );
  }

  setOrgRole(index: number, role: Role.RESTAURANT_ADMIN | Role.STAFF) {
    this.orgRows.update((rows) =>
      rows.map((row, i) => (i === index ? { ...row, role } : row)),
    );
  }

  cancel() {
    this.close({ saved: false } satisfies UserFormPopupResult);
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

  private save() {
    if (this.saving()) {
      return;
    }

    const roles = this.buildRolesPayload();
    if (!this.isEditing && !this.formPassword.trim()) {
      alert('رمز عبور برای کاربر جدید الزامی است.');
      return;
    }
    if (this.formPassword && this.formPassword.length < 6) {
      alert('رمز عبور باید حداقل ۶ کاراکتر باشد.');
      return;
    }
    if (!this.isSuperAdminActor && !roles.length) {
      alert('حداقل یک سازمان و نقش انتخاب کنید.');
      return;
    }

    this.saving.set(true);

    if (this.isEditing && this.user) {
      this.api
        .updateUser(this.user.id, {
          fullName: this.formFullName.trim(),
          email: this.formEmail.trim().toLowerCase(),
          isActive: this.formIsActive,
          ...(this.formPassword.trim()
            ? { password: this.formPassword.trim() }
            : {}),
          roles,
        })
        .subscribe({
          next: (saved) => {
            this.saving.set(false);
            this.close({
              saved: true,
              userId: saved.id,
            } satisfies UserFormPopupResult);
          },
          error: () => {
            this.saving.set(false);
            alert('ذخیره کاربر ناموفق بود');
          },
        });
      return;
    }

    this.api
      .createUser({
        fullName: this.formFullName.trim(),
        email: this.formEmail.trim().toLowerCase(),
        password: this.formPassword.trim(),
        isActive: this.formIsActive,
        roles,
      })
      .subscribe({
        next: (saved) => {
          this.saving.set(false);
          this.close({
            saved: true,
            userId: saved.id,
          } satisfies UserFormPopupResult);
        },
        error: (err) => {
          this.saving.set(false);
          alert(
            err?.status === 409
              ? 'این ایمیل قبلاً ثبت شده است'
              : 'ایجاد کاربر ناموفق بود',
          );
        },
      });
  }

  private buildRolesPayload() {
    const roles: Array<{ role: string; restaurantId: string | null }> = [];
    if (this.isSuperAdminActor && this.formIsSuperAdmin) {
      roles.push({ role: Role.SUPER_ADMIN, restaurantId: null });
    }
    for (const row of this.orgRows()) {
      if (!row.selected) {
        continue;
      }
      roles.push({ role: row.role, restaurantId: row.restaurantId });
    }
    return roles;
  }
}
