import { Component, input } from '@angular/core';

@Component({
  selector: 'svg[icon]',
  host: { 'aria-hidden': 'true' },
  template: `<svg:use xmlns:svg="http://www.w3.org/2000/svg" [attr.href]="'sprite.svg#' + icon()" />`,
})
export class Icon {
  readonly icon = input.required<string>();
}
