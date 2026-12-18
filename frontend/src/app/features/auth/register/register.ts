
import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule
  ],
  templateUrl: './register.html',
  styleUrl: './register.css'
})
export class Register {

  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);

  readonly loading = signal(false);
  readonly error = signal('');

  readonly registerForm = this.fb.nonNullable.group({
    fullName: ['', [
      Validators.required,
      Validators.maxLength(150),
      Validators.pattern(/\S/)
    ]],
    email: ['', [
      Validators.required,
      Validators.email,
      Validators.maxLength(254)
    ]],
    password: ['', [
      Validators.required,
      Validators.minLength(8),
      Validators.maxLength(72)
    ]],
    confirmPassword: ['', [
      Validators.required
    ]]
  }, {
    validators: [
      this.passwordMatchValidator,
      this.passwordByteLengthValidator
    ]
  });

  private passwordMatchValidator(
    control: AbstractControl
  ): ValidationErrors | null {

    const password = control.get('password')?.value;
    const confirmation = control.get('confirmPassword')?.value;

    return password === confirmation
      ? null
      : { passwordMismatch: true };
  }

  private passwordByteLengthValidator(
    control: AbstractControl
  ): ValidationErrors | null {

    const password = control.get('password')?.value ?? '';

    return new TextEncoder().encode(password).length > 72
      ? { passwordTooLong: true }
      : null;
  }

  register(): void {

    if (this.registerForm.invalid || this.loading()) {
      this.registerForm.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.error.set('');

    const values = this.registerForm.getRawValue();

    this.authService.register({
      fullName: values.fullName.trim(),
      email: values.email.trim(),
      password: values.password
    }).subscribe({
      next: () => {
        this.loading.set(false);
        void this.router.navigate(['/dashboard']);
      },
      error: (response) => {
        this.loading.set(false);

        if (response.status === 409) {
          this.error.set(
            'This email address is already registered.'
          );
        } else if (response.status === 400) {
          this.error.set(
            'Please check your registration details.'
          );
        } else {
          this.error.set(
            'Unable to register. Please try again.'
          );
        }
      }
    });
  }
}
