import { Component, input, model } from '@angular/core';
import { SpriteSvgIcon } from '../sprite-svg-icon/sprite-svg-icon';

@Component({
  selector: 'icon-toggle-button',
  imports: [SpriteSvgIcon],
  templateUrl: './icon-toggle-button.html',
  styleUrl: './icon-toggle-button.css',
})
export class IconToggleButton {
  readonly pressed = model.required<boolean>();
  readonly label = input.required<string>();
  readonly icon = input.required<string>();

  protected toggle(): void {
    this.pressed.update((pressed) => !pressed);
  }
}
