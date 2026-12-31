import { Component, input } from '@angular/core';

@Component({
  selector: 'svg[icon]',
  host: { 'aria-hidden': 'true' },
  styles: `
    :host {
      display: block;
      flex-shrink: 0;
      width: var(--icon-size, 1em);
      height: var(--icon-size, 1em);
      fill: currentColor;
    }
  `,
  template: `<svg:use width="100%" height="100%" xmlns:svg="http://www.w3.org/2000/svg" [attr.href]="'sprite.svg#' + icon()" />`,
})
export class SpriteSvgIcon {
  readonly icon = input.required<string>();
}
