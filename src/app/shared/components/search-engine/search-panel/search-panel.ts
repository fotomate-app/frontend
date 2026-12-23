import { Component, input, output } from '@angular/core';
import { Icon } from '../../icon/icon';

@Component({
  selector: 'search-panel',
  imports: [Icon],
  templateUrl: './search-panel.html',
  styleUrl: './search-panel.css',
})
export class SearchPanel {
  readonly results = input.required<readonly { text: string; fromHistory: boolean }[]>();
  readonly remove = output<string>();
}
