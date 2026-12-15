
import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

import {
  RegisterRequest,
  LoginRequest,
  AuthResponse,
  AuthUser
} from '../models/auth.model';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private readonly http = inject(HttpClient);

  private readonly apiUrl =
    'http://localhost:8080/api/auth';

  private readonly currentUser = signal<AuthUser | null>(null);

  private readonly accessToken = signal<string | null>(null);

  private expiresAt = 0;

  readonly user = this.currentUser.asReadonly();

  readonly isAuthenticated = computed(
    () => this.currentUser() !== null
  );

  register(request: RegisterRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(
      `${this.apiUrl}/register`,
      request
    ).pipe(
      tap(response => this.saveSession(response))
    );
  }

  login(request: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(
      `${this.apiUrl}/login`,
      request
    ).pipe(
      tap(response => this.saveSession(response))
    );
  }

  logout(): void {
    this.currentUser.set(null);
    this.accessToken.set(null);
    this.expiresAt = 0;
  }

  getToken(): string | null {

    if (Date.now() >= this.expiresAt) {
      this.logout();
      return null;
    }

    return this.accessToken();
  }

  private saveSession(response: AuthResponse): void {

    this.expiresAt =
      Date.now() + response.expiresIn * 1000;

    this.accessToken.set(response.accessToken);

    this.currentUser.set({
      userId: response.userId,
      fullName: response.fullName,
      email: response.email,
      roles: response.roles
    });
  }
}
