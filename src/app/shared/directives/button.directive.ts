import { booleanAttribute, Directive, input } from '@angular/core';

type Variant = 'primary' | 'secondary';
type Size = 'sm' | 'md' | 'lg';

@Directive({
  selector: 'button[fButton], a[fButton]',
  host: {
    '[attr.data-size]': 'size()',
    '[attr.data-variant]': 'variant()',
    '[attr.data-outline]': 'outline() ? "" : null',
  },
})
export class ButtonDirective {
  icon = input<string>();
  size = input<Size>('md');
  variant = input<Variant>('primary');
  outline = input(false, { transform: booleanAttribute });
}
