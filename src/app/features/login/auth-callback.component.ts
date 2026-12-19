import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';

/** Landing page for magic links: exchanges `?code=` for a session, then opens Today. */
@Component({
  selector: 'wr-auth-callback',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatProgressSpinnerModule, RouterLink],
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 16px;
      margin-top: 48px;
      text-align: center;
    }
  `,
  template: `
    @if (error(); as message) {
      <h1>Sign-in didn't work</h1>
      <p role="alert">{{ message }}</p>
      <a mat-flat-button routerLink="/login">Send a new link</a>
    } @else {
      <mat-spinner diameter="40" aria-label="Signing in" />
      <p>Signing you in…</p>
    }
  `,
})
export class AuthCallbackComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);

  protected readonly error = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    try {
      await this.auth.exchangeCode(this.document.location.href);
      await this.router.navigateByUrl('/today', { replaceUrl: true });
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : String(e));
    }
  }
}
