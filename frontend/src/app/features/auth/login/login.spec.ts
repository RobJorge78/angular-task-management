
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';

import { Login } from './login';

describe('Login', () => {
  let component: Login;
  let fixture: ComponentFixture<Login>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        provideHttpClient()
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have an invalid empty form', () => {
    expect(component.loginForm.invalid).toBe(true);
  });

  it('should reject an invalid email', () => {
    component.loginForm.patchValue({
      email: 'invalid-email',
      password: 'Password123!'
    });

    expect(component.loginForm.invalid).toBe(true);
  });

  it('should accept valid login details', () => {
    component.loginForm.patchValue({
      email: 'test@taskflow.example',
      password: 'Password123!'
    });

    expect(component.loginForm.valid).toBe(true);
  });
});
