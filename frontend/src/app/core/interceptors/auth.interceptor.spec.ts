
import { TestBed } from '@angular/core/testing';

import {
  HttpClient,
  provideHttpClient,
  withInterceptors
} from '@angular/common/http';

import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { Router } from '@angular/router';
import { vi } from 'vitest';

import { authInterceptor } from './auth.interceptor';
import { AuthService } from '../services/auth.service';

describe('AuthInterceptor', () => {

  let http: HttpClient;
  let httpMock: HttpTestingController;

  const apiUrl = '/api';

  const authServiceMock = {
    getToken: vi.fn(),
    logout: vi.fn()
  };

  const routerMock = {
    navigate: vi.fn()
  };

  beforeEach(() => {

    vi.resetAllMocks();

    routerMock.navigate.mockResolvedValue(true);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(
          withInterceptors([authInterceptor])
        ),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: authServiceMock
        },
        {
          provide: Router,
          useValue: routerMock
        }
      ]
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should attach JWT to task requests', () => {

    authServiceMock.getToken.mockReturnValue('test-token');

    http.get(`${apiUrl}/tasks`).subscribe();

    const req = httpMock.expectOne(`${apiUrl}/tasks`);

    expect(req.request.headers.get('Authorization'))
      .toBe('Bearer test-token');

    req.flush([]);
  });

  it('should attach JWT to project requests', () => {

    authServiceMock.getToken.mockReturnValue('test-token');

    http.get(`${apiUrl}/projects`).subscribe();

    const req = httpMock.expectOne(`${apiUrl}/projects`);

    expect(req.request.headers.get('Authorization'))
      .toBe('Bearer test-token');

    req.flush([]);
  });

  it('should not attach JWT when no token exists', () => {

    authServiceMock.getToken.mockReturnValue(null);

    http.get(`${apiUrl}/tasks`).subscribe();

    const req = httpMock.expectOne(`${apiUrl}/tasks`);

    expect(req.request.headers.has('Authorization'))
      .toBe(false);

    req.flush([]);
  });

  it('should not attach JWT to login requests', () => {

    authServiceMock.getToken.mockReturnValue('test-token');

    http.post(`${apiUrl}/auth/login`, {}).subscribe();

    const req = httpMock.expectOne(`${apiUrl}/auth/login`);

    expect(req.request.headers.has('Authorization'))
      .toBe(false);

    req.flush({});
  });

  it('should not attach JWT to registration requests', () => {

    authServiceMock.getToken.mockReturnValue('test-token');

    http.post(`${apiUrl}/auth/register`, {}).subscribe();

    const req = httpMock.expectOne(`${apiUrl}/auth/register`);

    expect(req.request.headers.has('Authorization'))
      .toBe(false);

    req.flush({});
  });

  it('should not expose JWT to external websites', () => {

    authServiceMock.getToken.mockReturnValue('test-token');

    const externalUrl = 'https://example.com/api/tasks';

    http.get(externalUrl).subscribe();

    const req = httpMock.expectOne(externalUrl);

    expect(req.request.headers.has('Authorization'))
      .toBe(false);

    req.flush([]);
  });

  it('should not attach JWT to protocol-relative external URLs', () => {

    authServiceMock.getToken.mockReturnValue('test-token');

    const externalUrl = '//example.com/api/tasks';

    http.get(externalUrl).subscribe();

    const req = httpMock.expectOne(externalUrl);

    expect(req.request.headers.has('Authorization')).toBe(false);

    req.flush([]);
  });

  it('should not attach JWT to similar non-API paths', () => {

    authServiceMock.getToken.mockReturnValue('test-token');

    http.get('/apiary/tasks').subscribe();

    const req = httpMock.expectOne('/apiary/tasks');

    expect(req.request.headers.has('Authorization')).toBe(false);

    req.flush([]);
  });

  it('should logout and redirect when a protected request returns 401', () => {

    authServiceMock.getToken.mockReturnValue('expired-token');

    http.get(`${apiUrl}/tasks`).subscribe({
      error: error => {
        expect(error.status).toBe(401);
      }
    });

    const req = httpMock.expectOne(`${apiUrl}/tasks`);

    req.flush({}, {
      status: 401,
      statusText: 'Unauthorized'
    });

    expect(authServiceMock.logout).toHaveBeenCalledTimes(1);

    expect(routerMock.navigate)
      .toHaveBeenCalledWith(['/login']);
  });

  it('should not logout when login returns 401', () => {

    http.post(`${apiUrl}/auth/login`, {}).subscribe({
      error: error => {
        expect(error.status).toBe(401);
      }
    });

    const req = httpMock.expectOne(`${apiUrl}/auth/login`);

    req.flush({}, {
      status: 401,
      statusText: 'Unauthorized'
    });

    expect(authServiceMock.logout).not.toHaveBeenCalled();

    expect(routerMock.navigate).not.toHaveBeenCalled();
  });

  it('should not logout when a protected request returns 403', () => {

    authServiceMock.getToken.mockReturnValue('test-token');

    http.get(`${apiUrl}/tasks`).subscribe({
      error: error => {
        expect(error.status).toBe(403);
      }
    });

    const req = httpMock.expectOne(`${apiUrl}/tasks`);

    req.flush({}, {
      status: 403,
      statusText: 'Forbidden'
    });

    expect(authServiceMock.logout).not.toHaveBeenCalled();

    expect(routerMock.navigate).not.toHaveBeenCalled();
  });
});
