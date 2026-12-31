import { computed, Directive, ElementRef, inject, input, linkedSignal, output } from '@angular/core';

interface Suggestion {
  text: string;
  fromHistory: boolean;
}

interface ActiveCell {
  row: number;
  remove: boolean;
}

let nextGridId = 0;

@Directive({
  selector: 'input[searchComboBox]',
  exportAs: 'searchComboBox',
  host: {
    '[attr.role]': 'comboBoxEnabled() ? "combobox" : null',
    '[attr.aria-haspopup]': 'comboBoxEnabled() ? "grid" : "dialog"',
    '[attr.aria-autocomplete]': 'comboBoxEnabled() ? "list" : null',
    '[attr.aria-expanded]': 'comboBoxEnabled() ? expanded() : null',
    '[attr.aria-controls]': 'expanded() ? gridId : null',
    '[attr.aria-activedescendant]': 'activeId()',
    '(keydown)': 'onKeydown($event)',
    '(blur)': 'reset()',
    '(input)': 'reset()',
    '(pointerdown)': 'reset()',
  },
})
export class SearchCombobox {
  readonly suggestions = input.required<readonly Suggestion[]>({ alias: 'searchComboBox' });
  readonly comboBoxEnabled = input(true);
  readonly suggestionsVisible = input(true);
  readonly openRequested = output<KeyboardEvent>();
  readonly chosen = output<string>();
  readonly removeFromHistory = output<string>();

  private readonly field = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  readonly gridId = 'search-grid-' + nextGridId++;
  readonly expanded = computed(() => this.comboBoxEnabled() && this.suggestionsVisible() && this.suggestions().length > 0);
  private readonly cell = linkedSignal<readonly Suggestion[], ActiveCell | null>({
    source: this.suggestions,
    computation: () => null,
  });
  readonly activeId = computed(() => {
    const cell = this.cell();
    return this.expanded() && cell ? this.cellId(cell.row, cell.remove) : null;
  });

  cellId(row: number, remove = false) {
    return this.gridId + (remove ? '-remove-' : '-value-') + row;
  }

  reset() {
    this.cell.set(null);
  }

  activate(row: number, remove = false) {
    const suggestion = this.suggestions()[row];
    if (!suggestion || (remove && !suggestion.fromHistory)) return;
    this.reset();
    this.field.focus({ preventScroll: true });
    if (remove) this.removeFromHistory.emit(suggestion.text);
    else this.chosen.emit(suggestion.text);
  }

  protected onKeydown(event: KeyboardEvent) {
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const { key } = event;
    const cell = this.expanded() ? this.cell() : null;
    if (key === 'Enter' && cell) {
      event.preventDefault();
      if (!event.repeat) this.activate(cell.row, cell.remove);
      return;
    }
    if (key === 'Enter' && this.comboBoxEnabled()) {
      event.preventDefault();
      if (!event.repeat) this.chosen.emit(this.field.value);
      return;
    }
    if (key === 'Enter' || key === ' ') {
      this.openRequested.emit(event);
      return;
    }
    if (!this.comboBoxEnabled()) return;
    const rows = this.suggestions();
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      if (!rows.length) return;
      event.preventDefault();
      if (!this.expanded()) this.openRequested.emit(event);
      const down = key === 'ArrowDown';
      const start = cell?.row ?? (down ? -1 : 0);
      const row = (start + (down ? 1 : -1) + rows.length) % rows.length;
      this.cell.set({ row, remove: false });
    } else if (cell && (key === 'ArrowLeft' || key === 'ArrowRight')) {
      const remove = key === 'ArrowRight';
      if (remove !== cell.remove && rows[cell.row].fromHistory) {
        event.preventDefault();
        this.cell.set({ row: cell.row, remove });
      } else {
        this.reset();
      }
    } else if (key === 'Escape' || key === 'Home' || key === 'End') {
      this.reset();
    }
  }
}
