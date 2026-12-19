import { TestBed } from '@angular/core/testing';
import { Router, UrlTree } from '@angular/router';
import { createFakeAuth, provideFakeAuth } from '../testing/fake-auth';
import { authGuard, guestGuard } from './auth.guard';

function run(guard: typeof authGuard, email: string | null, ready = Promise.resolve()) {
  const fake = { ...createFakeAuth({ email }), ready };
  TestBed.configureTestingModule({ providers: [provideFakeAuth(fake)] });
  const router = TestBed.inject(Router);
  const result = TestBed.runInInjectionContext(() => guard({} as never, {} as never));
  return { result: result as Promise<boolean | UrlTree>, router };
}

describe('authGuard', () => {
  it('redirects signed-out users to /login', async () => {
    const { result, router } = run(authGuard, null);
    expect(router.serializeUrl((await result) as UrlTree)).toBe('/login');
  });

  it('lets signed-in users through', async () => {
    const { result } = run(authGuard, 'reader@example.test');
    expect(await result).toBe(true);
  });

  it('waits for the stored session to be restored before deciding', async () => {
    let restore!: () => void;
    const ready = new Promise<void>((resolve) => (restore = resolve));
    const fake = { ...createFakeAuth(), ready };
    TestBed.configureTestingModule({ providers: [provideFakeAuth(fake)] });
    const result = TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));

    fake.setSession({ access_token: 't', user: { id: 'u1' } } as never);
    restore();

    expect(await result).toBe(true);
  });
});

describe('guestGuard', () => {
  it('shows the login page to signed-out users', async () => {
    const { result } = run(guestGuard, null);
    expect(await result).toBe(true);
  });

  it('sends signed-in users to /today', async () => {
    const { result, router } = run(guestGuard, 'reader@example.test');
    expect(router.serializeUrl((await result) as UrlTree)).toBe('/today');
  });
});
