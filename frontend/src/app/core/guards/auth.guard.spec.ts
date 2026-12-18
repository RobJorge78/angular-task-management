
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  Router,
  provideRouter
} from '@angular/router';

import { vi } from 'vitest';

import { authGuard, guestGuard } from './auth.guard';
import { AuthService } from '../services/auth.service';

describe('Authentication guards', () => {

  const authServiceMock = {
    getToken: vi.fn()
  };

  const route = {} as ActivatedRouteSnapshot;
  const state = {} as RouterStateSnapshot;

  let router: Router;

  beforeEach(() => {

    authServiceMock.getToken.mockReset();

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: authServiceMock
        }
      ]
    });

    router = TestBed.inject(Router);
  });

  it('should allow authenticated users to access protected routes', () => {

    authServiceMock.getToken.mockReturnValue('test-token');

    const result = TestBed.runInInjectionContext(
      () => authGuard(route, state)
    );

    expect(result).toBe(true);
  });

  it('should redirect unauthenticated users to login', () => {

    authServiceMock.getToken.mockReturnValue(null);

    const result = TestBed.runInInjectionContext(
      () => authGuard(route, state)
    );

    expect(result).toEqual(
      router.createUrlTree(['/login'])
    );
  });

  it('should allow guests to access authentication pages', () => {

    authServiceMock.getToken.mockReturnValue(null);

    const result = TestBed.runInInjectionContext(
      () => guestGuard(route, state)
    );

    expect(result).toBe(true);
  });

  it('should redirect authenticated users to dashboard', () => {

    authServiceMock.getToken.mockReturnValue('test-token');

    const result = TestBed.runInInjectionContext(
      () => guestGuard(route, state)
    );

    expect(result).toEqual(
      router.createUrlTree(['/dashboard'])
    );
  });
});
