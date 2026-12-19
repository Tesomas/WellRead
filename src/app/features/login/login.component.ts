import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { AuthService } from '../../core/auth.service';

type LoginState = 'idle' | 'sending' | 'sent';

@Component({
  selector: 'wr-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  styleUrl: './login.component.scss',
  template: `
    <mat-card class="login-card" appearance="outlined">
      @if (state() === 'sent') {
        <mat-card-header>
          <mat-card-title>Check your email</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <p>
            We sent a sign-in link to <strong>{{ email.value }}</strong>. Open it on this device to
            continue.
          </p>
        </mat-card-content>
        <mat-card-actions>
          <button mat-button type="button" (click)="startOver()">Use a different email</button>
        </mat-card-actions>
      } @else {
        <form [formGroup]="form" (ngSubmit)="submit()">
          <mat-card-header>
            <mat-card-title>Sign in to WellRead</mat-card-title>
            <mat-card-subtitle>We'll email you a sign-in link.</mat-card-subtitle>
          </mat-card-header>
          <mat-card-content>
            <mat-form-field class="email-field">
              <mat-label>Email</mat-label>
              <input matInput type="email" autocomplete="email" [formControl]="email" />
              @if (email.hasError('email')) {
                <mat-error>Enter a valid email address.</mat-error>
              } @else if (email.hasError('required')) {
                <mat-error>Enter your email address.</mat-error>
              }
            </mat-form-field>
            @if (error()) {
              <p class="error" role="alert">{{ error() }}</p>
            }
          </mat-card-content>
          <mat-card-actions>
            <button mat-flat-button type="submit" [disabled]="state() === 'sending'">
              {{ state() === 'sending' ? 'Sending…' : 'Email me a link' }}
            </button>
          </mat-card-actions>
        </form>
      }
    </mat-card>
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);

  protected readonly email = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.email],
  });
  protected readonly form = new FormGroup({ email: this.email });
  protected readonly state = signal<LoginState>('idle');
  protected readonly error = signal<string | null>(null);

  protected async submit(): Promise<void> {
    if (this.email.invalid) {
      this.email.markAsTouched();
      return;
    }
    this.state.set('sending');
    this.error.set(null);
    try {
      await this.auth.sendMagicLink(this.email.value);
      this.state.set('sent');
    } catch (e) {
      this.error.set(`Couldn't send the link: ${e instanceof Error ? e.message : String(e)}`);
      this.state.set('idle');
    }
  }

  protected startOver(): void {
    this.state.set('idle');
  }
}
