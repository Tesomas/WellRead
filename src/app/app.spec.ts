import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatToolbarHarness } from '@angular/material/toolbar/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('shows a toolbar titled WellRead', async () => {
    const fixture = TestBed.createComponent(App);
    const loader = TestbedHarnessEnvironment.loader(fixture);

    const toolbar = await loader.getHarness(MatToolbarHarness);

    expect(await toolbar.getRowsAsText()).toEqual(['WellRead']);
  });
});
