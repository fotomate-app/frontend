import {
  Component,
  computed,
  ElementRef,
  inject,
  input,
  model,
  output,
  viewChild,
} from '@angular/core';
import { mockFeatured, mockHistory, SearchService } from '../../../../services/search-service';
import { OverlayDialog } from '../../overlays/overlay-dialog/overlay-dialog';
import { SpriteSvgIcon } from '../../basics/sprite-svg-icon/sprite-svg-icon';
import { SearchCombobox } from '../search-suggestions/search-combobox';
import { SearchSuggestions } from '../search-suggestions/search-suggestions';

@Component({
  selector: 'search-dialog',
  imports: [SpriteSvgIcon, OverlayDialog, SearchCombobox, SearchSuggestions],
  styleUrl: './search-dialog.css',
  templateUrl: './search-dialog.html',
})
export class SearchDialog {
  readonly submitted = output<string>();
  query = model<string>('');
  remoteMatches = input<string[]>([]);
  featured = input<string[]>(mockFeatured);
  history = model<string[]>(mockHistory);

  private readonly search = inject(SearchService).createSearch({
    query: this.query,
    history: this.history,
    featured: this.featured,
    remoteMatches: this.remoteMatches,
  });

  readonly isEmptyQuery = this.search.isEmptyQuery;
  readonly results = this.search.results;
  readonly removeFromHistory = this.search.removeFromHistory;

  private readonly dialogRef = viewChild.required(OverlayDialog);
  private readonly inputRef = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly input = computed(() => this.inputRef().nativeElement);

  protected submitQuery(text: string) {
    if (!text.trim()) return;
    this.dialogRef().close();
    this.submitted.emit(text);
  }

  clearInput() {
    this.query.set('');
    this.input().focus();
  }

  isOpen(): boolean {
    return this.dialogRef().isOpen();
  }

  open(): void {
    this.dialogRef().open();
  }

  protected focusField(signal: AbortSignal): void {
    const field = this.input();
    // Keep focus and caret placement synchronous with the opening gesture.
    field.focus();
    const end = field.value.length;
    field.setSelectionRange(end, end);

    this.guardOpeningSelection(field, signal);
  }

  // Safari can reset the selection to zero after the first paint.
  private guardOpeningSelection(field: HTMLInputElement, session: AbortSignal): void {
    const initialValue = field.value;
    const guard = new AbortController();
    const stop = () => guard.abort();
    const timer = window.setTimeout(stop, 500);
    const options = { signal: guard.signal, capture: true };
    guard.signal.addEventListener('abort', () => window.clearTimeout(timer));
    session.addEventListener('abort', stop, options);
    for (const type of ['pointerdown', 'keydown', 'beforeinput', 'input', 'compositionstart', 'blur']) {
      field.addEventListener(type, stop, options);
    }

    if (!initialValue) {
      // An empty field always reports 0–0, even when WebKit loses the visible caret.
      // Reapply it once after the first paint, even if no selectionchange fires.
      let frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          stop();
          if (!this.isOpen() || !field.matches(':focus') || field.value) return;
          field.setSelectionRange(0, 0);
        });
      });
      guard.signal.addEventListener('abort', () => cancelAnimationFrame(frame));
      return;
    }

    field.ownerDocument.addEventListener('selectionchange', () => {
      if (!this.isOpen() || !field.matches(':focus') || field.value !== initialValue) {
        stop();
        return;
      }
      const end = initialValue.length;
      if (field.selectionStart === end && field.selectionEnd === end) return;
      stop();
      if (field.selectionStart === 0 && field.selectionEnd === 0) {
        field.setSelectionRange(end, end);
      }
    }, options);
  }
}
