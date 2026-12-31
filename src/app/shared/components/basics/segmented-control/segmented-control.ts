import { Component, computed, input, model } from '@angular/core';
import { SpriteSvgIcon } from '../sprite-svg-icon/sprite-svg-icon';

export interface SegmentOption<T extends string = string> {
  /** Unique within this control, independent of display order. */
  readonly value: T;
  readonly label: string;
  readonly icon?: string;
}

let nextGroupId = 0;

@Component({
  imports: [SpriteSvgIcon],
  selector: 'segmented-control',
  styleUrl: './segmented-control.css',
  templateUrl: './segmented-control.html',
})
export class SegmentedControl<T extends string = string> {
  readonly label = input.required<string>();
  readonly options = input.required<readonly SegmentOption<T>[]>();
  readonly selected = model.required<T>();

  protected readonly groupName = `segmented-control-${nextGroupId++}`;
  protected readonly selectedIndex = computed(() =>
    this.options().findIndex(option => option.value === this.selected()),
  );
}
