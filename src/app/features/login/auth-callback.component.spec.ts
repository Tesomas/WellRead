import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { createFakeAuth, provideFakeAuth } from '../../testing/fake-auth';
import { AuthCallbackComponent } from './auth-callback.component';

const CALLBACK_PATH = '/auth/callback?code=abc123';

async function setup(fake = createFakeAuth()) {
  TestBed.configureTestingModule({
    imports: [AuthCallbackComponent],
    providers: [provideFakeAuth(fake), provideRouter([])],
  });
  // jsdom allows same-origin history changes, so put the browser on the callback URL.
  window.history.replaceState(null, '', CALLBACK_PATH);
  const router = TestBed.inject(Router);
  const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
  const fixture = TestBed.createComponent(AuthCallbackComponent);
  await fixture.whenStable();
  return { fake, fixture, navigate, el: fixture.nativeElement as HTMLElement };
}

describe('AuthCallbackComponent', () => {
  afterEach(() => window.history.replaceState(null, '', '/'));

  it('exchanges the code from the URL, then opens Today', async () => {
    const { fake, navigate } = await setup();
    expect(fake.exchangeCode).toHaveBeenCalledWith(window.location.href);
    expect(window.location.href).toMatch(/\/auth\/callback\?code=abc123$/);
    expect(navigate).toHaveBeenCalledWith('/today', { replaceUrl: true });
  });

  it('shows the error and a way back to login when the link fails', async () => {
    const fake = createFakeAuth();
    fake.exchangeCode.mockRejectedValueOnce(new Error('Email link is invalid or has expired'));
    const { fixture, navigate, el } = await setup(fake);
    fixture.detectChanges();

    expect(navigate).not.toHaveBeenCalled();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('invalid or has expired');
    expect(el.querySelector('a')?.getAttribute('href')).toBe('/login');
  });
});
