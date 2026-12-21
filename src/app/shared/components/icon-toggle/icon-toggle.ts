import { Component, input, model } from '@angular/core';
import { Icon } from '../icon/icon';

@Component({
  selector: 'icon-toggle',
  imports: [Icon],
  templateUrl: './icon-toggle.html',
  styleUrl: './icon-toggle.css',
})
export class iconToggle {
  readonly active = model.required<boolean>();
  readonly label = input.required<string>();
  readonly icon = input.required<string>();

  protected toggle(): void {
    this.active.update((active) => !active);
  }
}
