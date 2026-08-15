import { afterNextRender, Component, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AXButtonComponent } from '@acorex/components/button';
import { AXCheckBoxComponent } from '@acorex/components/check-box';
import { AXDecoratorModule } from '@acorex/components/decorators';
import { AXFormComponent, AXFormModule } from '@acorex/components/form';
import { AXLabelModule } from '@acorex/components/label';
import { AXBasePageComponent } from '@acorex/components/page';
import { AXNumberBoxModule } from '@acorex/components/number-box';
import { AXTextBoxModule } from '@acorex/components/text-box';
import { MenuApiClient } from '@menu/shared-api-client';
import { Role, type AdminNavMenuDto } from '@menu/shared-domain';
import type {
  NavMenuFormPopupData,
  NavMenuFormPopupResult,
} from './nav-menu-form-popup.types';

@Component({
  selector: 'menu-nav-menu-form-popup',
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
  ],
  templateUrl: './nav-menu-form-popup.html',
})
export class NavMenuFormPopupComponent
  extends AXBasePageComponent
  implements NavMenuFormPopupData
{
  private readonly api = inject(MenuApiClient);

  menu?: AdminNavMenuDto;
  createMode = false;

  formKey = '';
  formTitle = '';
  formRoute = '';
  formIcon = 'fa-regular fa-circle';
  formSortOrder = 0;
  formIsActive = true;
  formRoles: Record<string, boolean> = {
    [Role.SUPER_ADMIN]: false,
    [Role.RESTAURANT_ADMIN]: false,
    [Role.STAFF]: false,
  };

  readonly roleOptions = [
    { id: Role.SUPER_ADMIN, name: 'سوپرادمین' },
    { id: Role.RESTAURANT_ADMIN, name: 'مدیر رستوران' },
    { id: Role.STAFF, name: 'کارمند' },
  ];

  readonly ready = signal(false);
  readonly saving = signal(false);

  private readonly formRef = viewChild<AXFormComponent>('formRef');

  constructor() {
    super();
    afterNextRender(() => this.hydrateFromData());
  }

  get isEditing() {
    return !!this.menu?.id;
  }

  private hydrateFromData() {
    if (this.menu) {
      this.formKey = this.menu.key;
      this.formTitle = this.menu.title;
      this.formRoute = this.menu.route;
      this.formIcon = this.menu.icon;
      this.formSortOrder = this.menu.sortOrder;
      this.formIsActive = this.menu.isActive;
      this.formRoles = {
        [Role.SUPER_ADMIN]: this.menu.roles.includes(Role.SUPER_ADMIN),
        [Role.RESTAURANT_ADMIN]: this.menu.roles.includes(Role.RESTAURANT_ADMIN),
        [Role.STAFF]: this.menu.roles.includes(Role.STAFF),
      };
    }
    this.ready.set(true);
  }

  cancel() {
    this.close({ saved: false } satisfies NavMenuFormPopupResult);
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

  private selectedRoles(): Role[] {
    return this.roleOptions
      .filter((r) => this.formRoles[r.id])
      .map((r) => r.id);
  }

  private save() {
    if (this.saving()) {
      return;
    }
    const roles = this.selectedRoles();
    if (!roles.length) {
      alert('حداقل یک نقش را انتخاب کنید.');
      return;
    }

    this.saving.set(true);
    const body = {
      key: this.formKey.trim(),
      title: this.formTitle.trim(),
      route: this.formRoute.trim(),
      icon: this.formIcon.trim(),
      sortOrder: Number(this.formSortOrder) || 0,
      isActive: this.formIsActive,
      roles,
    };

    const req$ = this.isEditing
      ? this.api.updateNavMenu(this.menu!.id, body)
      : this.api.createNavMenu(body);

    req$.subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.close({
          saved: true,
          menuId: saved.id,
        } satisfies NavMenuFormPopupResult);
      },
      error: () => this.saving.set(false),
    });
  }
}
