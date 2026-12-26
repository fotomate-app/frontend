import { afterRenderEffect, Component, ElementRef, inject, input } from '@angular/core';
import { Icon } from '../../icon/icon';
import { SearchCombobox } from './search-combobox';

@Component({
  selector: 'search-suggestions',
  imports: [Icon],
  host: { '(mousedown)': '$event.preventDefault()' },
  templateUrl: './search-suggestions.html',
  styleUrl: './search-suggestions.css',
})
export class SearchSuggestions {
  readonly comboBox = input.required<SearchCombobox>();

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterRenderEffect(() => {
      const id = this.comboBox().activeId();
      if (id) host.querySelector('#' + id)?.scrollIntoView?.({ block: 'nearest' });
    });
  }
}
