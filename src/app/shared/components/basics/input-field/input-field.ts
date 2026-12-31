import { Component, ViewEncapsulation } from '@angular/core';

@Component({
  selector: 'input-field',
  // Projected native controls belong to the consumer. Scope their styles to this selector.
  encapsulation: ViewEncapsulation.None,
  styleUrl: './input-field.css',
  template: `
    <span class="prefix"><ng-content select="[prefix]" /></span>
    <ng-content select="input, button" />
    <span class="suffix"><ng-content select="[suffix]" /></span>
  `,
})
export class InputField {}
