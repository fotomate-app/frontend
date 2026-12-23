import { booleanAttribute, Component, input } from '@angular/core';

type Variant = 'primary' | 'secondary';

@Component({
  selector: 'button[fButton], a[fButton]',
  template: '<ng-content />',
  styleUrl: './button.css',
  host: {
    '[attr.data-variant]': 'variant()',
    '[attr.data-outline]': 'outline() ? "" : null',
  },
})
export class Button {
  variant = input<Variant>('primary');
  outline = input(false, { transform: booleanAttribute });
}
