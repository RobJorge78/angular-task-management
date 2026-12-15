
import { Component, inject, signal } from '@angular/core';
import {
  Router,
  RouterOutlet,
  RouterLink,
  RouterLinkActive
} from '@angular/router';

import { MatButtonModule } from '@angular/material/button';

import { AuthService } from './core/services/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatButtonModule
  ],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {

  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly title = signal('TaskFlow');

  readonly user = this.authService.user;

  readonly isAuthenticated =
    this.authService.isAuthenticated;

  logout(): void {

    this.authService.logout();

    void this.router.navigate(['/login']);
  }
}
