import { Component, ViewEncapsulation } from '@angular/core';
import { RouterModule } from '@angular/router';


@Component({
  selector: 'menu-auth-layout',
  imports: [RouterModule],
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.css',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'block h-full w-full' },
})
export class AuthLayout {}
