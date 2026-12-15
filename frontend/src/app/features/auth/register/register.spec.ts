
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';

import { Register } from './register';

describe('Register', () => {
  let component: Register;
  let fixture: ComponentFixture<Register>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Register],
      providers: [
        provideRouter([]),
        provideHttpClient()
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Register);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have an invalid empty form', () => {
    expect(component.registerForm.invalid).toBe(true);
  });

  it('should reject mismatched passwords', () => {
    component.registerForm.patchValue({
      fullName: 'Test User',
      email: 'test@taskflow.example',
      password: 'Password123!',
      confirmPassword: 'Different123!'
    });

    expect(
      component.registerForm.hasError('passwordMismatch')
    ).toBe(true);
  });

  it('should reject short passwords', () => {
    component.registerForm.patchValue({
      fullName: 'Test User',
      email: 'test@taskflow.example',
      password: '123',
      confirmPassword: '123'
    });

    expect(component.registerForm.invalid).toBe(true);
  });

  it('should accept valid registration details', () => {
    component.registerForm.patchValue({
      fullName: 'Test User',
      email: 'test@taskflow.example',
      password: 'Password123!',
      confirmPassword: 'Password123!'
    });

    expect(component.registerForm.valid).toBe(true);
  });
});
