import { computed, signal } from '@angular/core';
import type { Session, User } from '@supabase/supabase-js';
import { AuthService } from '../core/auth.service';

/** A stand-in AuthService for component and guard tests. */
export function createFakeAuth(options: { email?: string | null } = {}) {
  const session = signal<Session | null>(
    options.email
      ? ({ access_token: 't', user: { id: 'u1', email: options.email } } as unknown as Session)
      : null,
  );
  const fake = {
    session: session.asReadonly(),
    user: computed<User | null>(() => session()?.user ?? null),
    ready: Promise.resolve(),
    redirectUrl: 'http://localhost:4200/auth/callback',
    sendMagicLink: vi.fn<(email: string) => Promise<void>>(async () => undefined),
    exchangeCode: vi.fn<(url: string) => Promise<void>>(async () => undefined),
    signOut: vi.fn(async (): Promise<void> => session.set(null)),
    setSession: (s: Session | null) => session.set(s),
  };
  return fake;
}

export type FakeAuth = ReturnType<typeof createFakeAuth>;

export function provideFakeAuth(fake: FakeAuth) {
  return { provide: AuthService, useValue: fake };
}
