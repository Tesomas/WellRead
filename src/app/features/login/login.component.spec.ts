import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { createFakeAuth, FakeAuth, provideFakeAuth } from '../../testing/fake-auth';
import { LoginComponent } from './login.component';

async function setup(fake: FakeAuth = createFakeAuth()) {
  TestBed.configureTestingModule({ imports: [LoginComponent], providers: [provideFakeAuth(fake)] });
  const fixture = TestBed.createComponent(LoginComponent);
  const loader = TestbedHarnessEnvironment.loader(fixture);
  const el = fixture.nativeElement as HTMLElement;
  return { fake, fixture, loader, el };
}

describe('LoginComponent', () => {
  it('sends a magic link and shows the check-your-email state', async () => {
    const { fake, fixture, loader, el } = await setup();

    await (await loader.getHarness(MatInputHarness)).setValue('reader@example.test');
    await (await loader.getHarness(MatButtonHarness.with({ text: 'Email me a link' }))).click();
    await fixture.whenStable();

    expect(fake.sendMagicLink).toHaveBeenCalledWith('reader@example.test');
    expect(el.textContent).toContain('Check your email');
    expect(el.textContent).toContain('reader@example.test');
  });

  it('does not send anything for an invalid email', async () => {
    const { fake, fixture, loader, el } = await setup();

    await (await loader.getHarness(MatInputHarness)).setValue('not-an-email');
    await (await loader.getHarness(MatButtonHarness.with({ text: 'Email me a link' }))).click();
    await fixture.whenStable();

    expect(fake.sendMagicLink).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Enter a valid email address.');
  });

  it('shows the error and stays on the form when sending fails', async () => {
    const fake = createFakeAuth();
    fake.sendMagicLink.mockRejectedValueOnce(new Error('rate limited'));
    const { fixture, loader, el } = await setup(fake);

    await (await loader.getHarness(MatInputHarness)).setValue('reader@example.test');
    await (await loader.getHarness(MatButtonHarness.with({ text: 'Email me a link' }))).click();
    await fixture.whenStable();

    expect(el.querySelector('[role="alert"]')?.textContent).toContain('rate limited');
    expect(el.textContent).not.toContain('Check your email');
  });

  it('lets you go back and use a different email', async () => {
    const { fixture, loader, el } = await setup();
    await (await loader.getHarness(MatInputHarness)).setValue('reader@example.test');
    await (await loader.getHarness(MatButtonHarness.with({ text: 'Email me a link' }))).click();
    await fixture.whenStable();

    await (
      await loader.getHarness(MatButtonHarness.with({ text: 'Use a different email' }))
    ).click();

    expect(el.textContent).toContain('Sign in to WellRead');
  });
});
