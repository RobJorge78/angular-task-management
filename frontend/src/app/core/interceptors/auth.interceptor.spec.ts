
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

import { vi } from 'vitest';

import { authInterceptor } from './auth.interceptor';
import { AuthService } from '../services/auth.service';

describe('AuthInterceptor', () => {

  let http: HttpClient;
  let httpMock: HttpTestingController;

  const apiUrl = 'http://localhost:8080/api';

  const authServiceMock = {
    getToken: vi.fn()
  };

  beforeEach(() => {

    authServiceMock.getToken.mockReset();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(
          withInterceptors([authInterceptor])
        ),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: authServiceMock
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
});
