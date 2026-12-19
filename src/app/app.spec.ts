import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatTabNavBarHarness } from '@angular/material/tabs/testing';
import { MatToolbarHarness } from '@angular/material/toolbar/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { createFakeAuth, provideFakeAuth } from './testing/fake-auth';

function setup(email: string | null) {
  const fake = createFakeAuth({ email });
  TestBed.configureTestingModule({
    imports: [App],
    providers: [provideRouter([]), provideFakeAuth(fake)],
  });
  const fixture = TestBed.createComponent(App);
  const loader = TestbedHarnessEnvironment.loader(fixture);
  return { fake, fixture, loader, router: TestBed.inject(Router) };
}

describe('App shell', () => {
  it('shows only the WellRead toolbar when signed out', async () => {
    const { loader } = setup(null);

    const toolbar = await loader.getHarness(MatToolbarHarness);

    expect(await toolbar.getRowsAsText()).toEqual(['WellRead']);
    expect(await loader.getHarnessOrNull(MatTabNavBarHarness)).toBeNull();
  });

  it('shows the nav links and the user when signed in', async () => {
    const { loader, fixture } = setup('reader@example.test');

    const nav = await loader.getHarness(MatTabNavBarHarness);
    const labels = await Promise.all((await nav.getLinks()).map((l) => l.getLabel()));

    expect(labels).toEqual(['Today', 'Books', 'History', 'Export']);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('reader@example.test');
  });

  it('signs out and returns to /login', async () => {
    const { fake, loader, router } = setup('reader@example.test');
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    await (
      await loader.getHarness(MatButtonHarness.with({ selector: '[aria-label="Sign out"]' }))
    ).click();

    expect(fake.signOut).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/login');
    expect(await loader.getHarnessOrNull(MatTabNavBarHarness)).toBeNull();
  });
});
