import { Component, input, model } from '@angular/core';

@Component({
  imports: [],
  selector: 'toggle-button',
  styleUrl: './toggle-button.css',
  templateUrl: './toggle-button.html',
})
export class ToggleButton {
  readonly textLeft = input<string>();
  readonly textRight = input<string>();
  readonly iconLeft = input<string>();
  readonly iconRight = input<string>();

  active = model<'left' | 'right'>('left');

  toggleLeft: () => void = () => this.active.set('left');

  toggleRight: () => void = () => this.active.set('right');
}
