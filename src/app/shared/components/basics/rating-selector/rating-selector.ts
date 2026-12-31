import { Component, computed, input, model, signal } from '@angular/core';
import { SpriteSvgIcon } from '../sprite-svg-icon/sprite-svg-icon';

let nextGroup = 0;

@Component({
  selector: 'rating-selector',
  imports: [SpriteSvgIcon],
  styleUrl: './rating-selector.css',
  template: `
    <div role="radiogroup" [attr.aria-label]="ariaLabel()" (pointerleave)="preview.set(null)">
      @for (star of stars(); track star) {
        <label [class.filled]="star <= highlighted()"
               (pointerenter)="preview.set(disabled() ? null : star)">
          <input type="radio" [name]="group" [value]="star"
                 [attr.aria-label]="star === 1 ? '1 star' : star + ' stars'"
                 [attr.aria-keyshortcuts]="clearable() ? 'Delete Backspace' : null"
                 [checked]="value() === star" [disabled]="disabled()"
                 (click)="onClick(star)" (change)="value.set(star)" (keydown)="onKeyDown($event)" />
          <svg icon="star" />
        </label>
      }
    </div>
  `,
})
export class RatingSelector {
  readonly value = model<number | null>(null);
  readonly maxStars = input(5);
  readonly ariaLabel = input.required<string>();
  readonly disabled = input(false);
  readonly clearable = input(false);
  protected readonly group = 'rating-' + nextGroup++;
  protected readonly stars = computed(() => Array.from({ length: this.maxStars() }, (_, i) => i + 1));
  protected readonly preview = signal<number | null>(null);
  protected readonly highlighted = computed(() => this.preview() ?? this.value() ?? 0);

  protected onClick(star: number): void {
    // Reselecting a checked radio fires click but no change event.
    if (this.clearable() && !this.disabled() && this.value() === star) {
      this.preview.set(null);
      this.value.set(null);
    }
  }

  protected onKeyDown(event: KeyboardEvent): void {
    this.preview.set(null);
    if (!this.clearable() || this.disabled()) return;
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      this.value.set(null);
    }
  }
}
