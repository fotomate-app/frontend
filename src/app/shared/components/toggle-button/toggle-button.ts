import { Component, input, model } from '@angular/core';
import { Icon } from '../icon/icon';

@Component({
  imports: [Icon],
  selector: 'toggle-button',
  styleUrl: './toggle-button.css',
  templateUrl: './toggle-button.html',
})
export class ToggleButton {
  readonly textLeft = input.required<string>();
  readonly textRight = input.required<string>();
  readonly iconLeft = input<string>();
  readonly iconRight = input<string>();

  active = model<'left' | 'right'>('left');

  toggleLeft: () => void = () => this.active.set('left');

  toggleRight: () => void = () => this.active.set('right');
}
