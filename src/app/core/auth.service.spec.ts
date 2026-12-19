import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { AuthService, AuthServiceError } from './auth.service';
import { SUPABASE } from './supabase.client';

type AuthListener = (event: AuthChangeEvent, session: Session | null) => void;

function fakeSession(email = 'reader@example.test'): Session {
  return { access_token: 't', user: { id: 'u1', email } } as unknown as Session;
}

function createSupabaseMock(storedSession: Session | null = null) {
  let listener: AuthListener = () => undefined;
  const unsubscribe = vi.fn();
  const auth = {
    onAuthStateChange: vi.fn((cb: AuthListener) => {
      listener = cb;
      return { data: { subscription: { unsubscribe } } };
    }),
    getSession: vi.fn(async () => ({ data: { session: storedSession }, error: null })),
    signInWithOtp: vi.fn(async () => ({ data: {}, error: null as unknown })),
    exchangeCodeForSession: vi.fn(async () => ({
      data: { session: fakeSession() as Session | null },
      error: null as unknown,
    })),
    signOut: vi.fn(async () => ({ error: null as unknown })),
  };
  return {
    client: { auth },
    auth,
    unsubscribe,
    emit: (e: AuthChangeEvent, s: Session | null) => listener(e, s),
  };
}

function setup(options: { storedSession?: Session | null; baseURI?: string } = {}) {
  const mock = createSupabaseMock(options.storedSession ?? null);
  const providers: unknown[] = [{ provide: SUPABASE, useValue: mock.client }];
  if (options.baseURI) {
    providers.push({ provide: DOCUMENT, useValue: { baseURI: options.baseURI } });
  }
  TestBed.configureTestingModule({ providers: providers as never[] });
  return { service: TestBed.inject(AuthService), ...mock };
}

describe('AuthService', () => {
  it('starts signed out when nothing is stored', async () => {
    const { service } = setup();
    await service.ready;
    expect(service.session()).toBeNull();
    expect(service.user()).toBeNull();
  });

  it('restores a stored session before ready resolves', async () => {
    const stored = fakeSession('stored@example.test');
    const { service } = setup({ storedSession: stored });
    await service.ready;
    expect(service.session()).toBe(stored);
    expect(service.user()?.email).toBe('stored@example.test');
  });

  it('updates the session signal on auth state changes', async () => {
    const { service, emit } = setup();
    await service.ready;

    const session = fakeSession();
    emit('SIGNED_IN', session);
    expect(service.session()).toBe(session);
    expect(service.user()?.id).toBe('u1');

    emit('SIGNED_OUT', null);
    expect(service.session()).toBeNull();
  });

  it('does not let a slow stored-session lookup overwrite a newer sign-in', async () => {
    const { service, emit } = setup();
    const session = fakeSession();
    emit('SIGNED_IN', session);
    await service.ready;
    expect(service.session()).toBe(session);
  });

  it('unsubscribes from auth events when destroyed', () => {
    const { unsubscribe } = setup();
    TestBed.resetTestingModule();
    expect(unsubscribe).toHaveBeenCalledOnce();
  });

  describe('redirectUrl', () => {
    it('is /auth/callback at the local root', () => {
      const { service } = setup({ baseURI: 'http://localhost:4200/' });
      expect(service.redirectUrl).toBe('http://localhost:4200/auth/callback');
    });

    it('stays under /WellRead/ on GitHub Pages, whatever page is open', () => {
      const { service } = setup({ baseURI: 'https://tesomas.github.io/WellRead/' });
      expect(service.redirectUrl).toBe('https://tesomas.github.io/WellRead/auth/callback');
    });
  });

  describe('sendMagicLink', () => {
    it('sends a trimmed email with the callback redirect', async () => {
      const { service, auth } = setup({ baseURI: 'https://tesomas.github.io/WellRead/' });
      await service.sendMagicLink('  reader@example.test ');
      expect(auth.signInWithOtp).toHaveBeenCalledWith({
        email: 'reader@example.test',
        options: { emailRedirectTo: 'https://tesomas.github.io/WellRead/auth/callback' },
      });
    });

    it('throws an AuthServiceError when Supabase refuses', async () => {
      const { service, auth } = setup();
      auth.signInWithOtp.mockResolvedValueOnce({ data: {}, error: { message: 'rate limited' } });
      await expect(service.sendMagicLink('reader@example.test')).rejects.toMatchObject({
        name: 'AuthServiceError',
        operation: 'sendMagicLink',
        message: 'rate limited',
      });
    });
  });

  describe('exchangeCode', () => {
    it('exchanges the code from the callback URL and sets the session', async () => {
      const { service, auth } = setup();
      await service.exchangeCode('http://localhost:4200/auth/callback?code=abc123');
      expect(auth.exchangeCodeForSession).toHaveBeenCalledWith('abc123');
      expect(service.user()?.email).toBe('reader@example.test');
    });

    it('reports the error description when the link carries no code', async () => {
      const { service, auth } = setup();
      const url =
        'http://localhost:4200/auth/callback?error=access_denied&error_description=Email+link+is+invalid+or+has+expired';
      await expect(service.exchangeCode(url)).rejects.toThrow(
        'Email link is invalid or has expired',
      );
      expect(auth.exchangeCodeForSession).not.toHaveBeenCalled();
    });

    it('throws an AuthServiceError when the exchange fails', async () => {
      const { service, auth } = setup();
      auth.exchangeCodeForSession.mockResolvedValueOnce({
        data: { session: null },
        error: { message: 'invalid flow state' },
      });
      await expect(
        service.exchangeCode('http://localhost:4200/auth/callback?code=stale'),
      ).rejects.toBeInstanceOf(AuthServiceError);
      expect(service.session()).toBeNull();
    });
  });

  describe('signOut', () => {
    it('clears the session', async () => {
      const { service, emit, auth } = setup();
      emit('SIGNED_IN', fakeSession());
      await service.signOut();
      expect(auth.signOut).toHaveBeenCalled();
      expect(service.session()).toBeNull();
    });

    it('keeps the session and throws when sign-out fails', async () => {
      const { service, emit, auth } = setup();
      emit('SIGNED_IN', fakeSession());
      auth.signOut.mockResolvedValueOnce({ error: { message: 'network down' } });
      await expect(service.signOut()).rejects.toThrow('network down');
      expect(service.session()).not.toBeNull();
    });
  });
});
