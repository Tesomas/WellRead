import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Stands in for a feature page until its task is built. Title comes from route data. */
@Component({
  selector: 'wr-placeholder',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>{{ title() }}</h1>
    <p>Coming soon.</p>
  `,
})
export class PlaceholderComponent {
  readonly title = input('');
}
