import { booleanAttribute, Component, input } from '@angular/core';

type Variant = 'primary' | 'secondary';

@Component({
  selector: 'button[fButton], a[fButton]',
  template: '<ng-content />',
  styleUrl: './button.css',
  host: {
    '[attr.data-variant]': 'variant()',
    '[attr.data-raised]': 'raised() ? "" : null',
    '[attr.data-outline]': 'outline() ? "" : null',
  },
})
export class Button {
  variant = input<Variant>('primary');
  readonly raised = input(false, { transform: booleanAttribute });
  outline = input(false, { transform: booleanAttribute });
}
