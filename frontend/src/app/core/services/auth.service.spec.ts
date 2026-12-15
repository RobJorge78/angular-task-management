
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { vi } from 'vitest';

import { AuthService } from './auth.service';
import { AuthResponse } from '../models/auth.model';

describe('AuthService', () => {

  let service: AuthService;
  let httpMock: HttpTestingController;

  const apiUrl = 'http://localhost:8080/api/auth';

  const mockResponse: AuthResponse = {
    accessToken: 'test-jwt-token',
    tokenType: 'Bearer',
    expiresIn: 3600,
    userId: 1,
    fullName: 'Test User',
    email: 'test@taskflow.example',
    roles: ['ROLE_USER']
  };

  const credentials = {
    email: 'test@taskflow.example',
    password: 'Password123!'
  };

  beforeEach(() => {

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    vi.restoreAllMocks();
  });

  function loginUser(): void {

    service.login(credentials).subscribe();

    const req = httpMock.expectOne(`${apiUrl}/login`);

    req.flush(mockResponse);
  }

  it('should create the service', () => {
    expect(service).toBeTruthy();
  });

  it('should initially be unauthenticated', () => {

    expect(service.isAuthenticated()).toBe(false);
    expect(service.user()).toBeNull();
    expect(service.getToken()).toBeNull();
  });

  it('should log in and save the session', () => {

    service.login(credentials).subscribe();

    const req = httpMock.expectOne(`${apiUrl}/login`);

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(credentials);

    req.flush(mockResponse);

    expect(service.isAuthenticated()).toBe(true);
    expect(service.user()?.email).toBe(credentials.email);
    expect(service.getToken()).toBe('test-jwt-token');
  });

  it('should register and save the session', () => {

    const request = {
      fullName: 'Test User',
      ...credentials
    };

    service.register(request).subscribe();

    const req = httpMock.expectOne(`${apiUrl}/register`);

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(request);

    req.flush(mockResponse);

    expect(service.isAuthenticated()).toBe(true);
    expect(service.user()?.fullName).toBe('Test User');
  });

  it('should reject incorrect login credentials', () => {

    service.login(credentials).subscribe({
      next: () => {
        throw new Error('Login should have failed');
      },
      error: response => {
        expect(response.status).toBe(401);
      }
    });

    const req = httpMock.expectOne(`${apiUrl}/login`);

    req.flush(null, {
      status: 401,
      statusText: 'Unauthorized'
    });

    expect(service.isAuthenticated()).toBe(false);
  });

  it('should clear the session on logout', () => {

    loginUser();

    service.logout();

    expect(service.isAuthenticated()).toBe(false);
    expect(service.user()).toBeNull();
    expect(service.getToken()).toBeNull();
  });

  it('should reject expired tokens', () => {

    loginUser();

    const futureTime = Date.now() + 3601000;

    vi.spyOn(Date, 'now').mockReturnValue(futureTime);

    expect(service.getToken()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
    expect(service.user()).toBeNull();
  });
});
