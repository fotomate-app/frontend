import { Component, input } from '@angular/core';

type Variant = 'primary' | 'secondary' | 'accent' | 'action';

@Component({
  selector: 'button[fButton], a[fButton]',
  template: '<ng-content />',
  styleUrl: './button.css',
  host: {
    '[attr.data-variant]': 'variant()',
    '[attr.data-active]': 'active() ? "" : null',
    '[attr.data-raised]': 'raised() ? "" : null',
    '[attr.data-outline]': 'outline() ? "" : null',
  },
})
export class Button {
  readonly variant = input<Variant>('primary');
  readonly active = input<boolean>(false);
  readonly outline = input<boolean>(false);
  readonly raised = input<boolean>(false);
}
