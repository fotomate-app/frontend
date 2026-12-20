import { booleanAttribute, computed, Directive, input } from '@angular/core';

@Directive({
  selector: 'button[fButton], a[fButton]',
  host: {
    '[class]': 'classes()'
  }
})
export class ButtonDirective {

  icon = input<string>()
  size = input<Size>('md')
  variant = input<Variant>('primary')
  outline = input(false, { transform: booleanAttribute })

  classes = computed(() => [
    BASE,
    SIZES[this.size()],
    this.outline() ? OUTLINE[this.variant()] : SOLID[this.variant()]
  ].join(' ') )

}

type Variant = 'primary' | 'secondary'
type Size = 'sm' | 'md' | 'lg'

const BASE = 'inline-flex items-center justify-center rounded-full hover:cursor-pointer'

const SIZES: Record<Size, string> = {
  sm: 'px-3 py-1',
  md: 'px-6 py-2',
  lg: 'px-12 py-3'
}

const OUTLINE: Record<Variant, string> = {
  primary: 'border border-surface text-surface hover:text-background hover:bg-surface',
  secondary: 'border border-surface text-surface'
}

const SOLID: Record<Variant, string> = {
  primary: 'bg-surface text-background',
  secondary: 'bg-black text-white'
}
