import { computed, DestroyRef, DOCUMENT, inject, Injectable, signal } from '@angular/core';
import type { Session, User } from '@supabase/supabase-js';
import { SUPABASE } from './supabase.client';

/** Thrown when a sign-in step fails. `cause` holds the underlying Supabase error, if any. */
export class AuthServiceError extends Error {
  constructor(
    readonly operation: string,
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = 'AuthServiceError';
  }
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly db = inject(SUPABASE);
  private readonly document = inject(DOCUMENT);

  private readonly sessionState = signal<Session | null>(null);

  /** The current session, or null when signed out. Kept in step with Supabase auth events. */
  readonly session = this.sessionState.asReadonly();
  readonly user = computed<User | null>(() => this.sessionState()?.user ?? null);

  /** Resolves once the stored session (if any) has been restored. Guards wait on this. */
  readonly ready: Promise<void>;

  constructor() {
    let heardAuthEvent = false;
    const { data } = this.db.auth.onAuthStateChange((_event, session) => {
      heardAuthEvent = true;
      this.sessionState.set(session);
    });
    inject(DestroyRef).onDestroy(() => data.subscription.unsubscribe());

    this.ready = this.db.auth.getSession().then(({ data: { session } }) => {
      // An auth event that arrived first is newer than the stored session: keep it.
      if (!heardAuthEvent) this.sessionState.set(session);
    });
  }

  /** Where magic links send the user back to: `<base href>auth/callback`. */
  get redirectUrl(): string {
    return new URL('auth/callback', this.document.baseURI).href;
  }

  async sendMagicLink(email: string): Promise<void> {
    const { error } = await this.db.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: this.redirectUrl },
    });
    if (error) throw new AuthServiceError('sendMagicLink', error.message, { cause: error });
  }

  /** Completes sign-in from the callback URL (`?code=...`, or `?error_description=...`). */
  async exchangeCode(url: string): Promise<void> {
    const params = new URL(url).searchParams;
    const code = params.get('code');
    if (!code) {
      const reason = params.get('error_description') ?? 'The sign-in link has no code.';
      throw new AuthServiceError('exchangeCode', reason);
    }
    const { data, error } = await this.db.auth.exchangeCodeForSession(code);
    if (error) throw new AuthServiceError('exchangeCode', error.message, { cause: error });
    this.sessionState.set(data.session);
  }

  async signOut(): Promise<void> {
    const { error } = await this.db.auth.signOut();
    if (error) throw new AuthServiceError('signOut', error.message, { cause: error });
    this.sessionState.set(null);
  }
}
