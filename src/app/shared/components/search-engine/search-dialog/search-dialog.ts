import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  model,
  viewChild,
} from '@angular/core';
import { mockFeatured, mockHistory, SearchService } from '../../../../services/search-service';
import { preventScrollChaining } from '../../../utils/prevent-scroll-chaining';
import { Icon } from '../../icon/icon';
import { SearchCombobox } from '../search-suggestions/search-combobox';
import { SearchSuggestions } from '../search-suggestions/search-suggestions';

@Component({
  selector: 'search-dialog',
  imports: [Icon, SearchCombobox, SearchSuggestions],
  styleUrl: './search-dialog.css',
  templateUrl: './search-dialog.html',
})
export class SearchDialog {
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

  private readonly dialogRef = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly inputRef = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly input = computed(() => this.inputRef().nativeElement);

  private dialogEvents?: AbortController;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.dialogEvents?.abort());
  }

  protected chooseSuggestion(text: string) {
    this.query.set(text);
    this.dialogRef().nativeElement.close();
  }

  clearInput() {
    this.query.set('');
    this.input().focus();
  }

  isOpen(): boolean {
    return this.dialogRef().nativeElement.open;
  }

  open(): void {
    const dialog = this.dialogRef().nativeElement;
    if (dialog.open) return;

    dialog.showModal();
    const field = this.input();
    // Keep focus and caret placement synchronous with the opening gesture.
    field.focus();
    const end = field.value.length;
    field.setSelectionRange(end, end);

    this.dialogEvents?.abort();
    this.dialogEvents = new AbortController();
    const { signal } = this.dialogEvents;
    preventScrollChaining(dialog, signal);

    this.guardOpeningSelection(field, signal);

    const viewport = window.visualViewport;
    if (!viewport) return;

    const resize = () => {
      dialog.style.setProperty('--visual-viewport-height', `${viewport.height}px`);
      dialog.style.top = `${viewport.offsetTop}px`;
    };
    viewport.addEventListener('resize', resize, { signal });
    viewport.addEventListener('scroll', resize, { signal });
    resize();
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

  protected onClose(): void {
    const dialog = this.dialogRef().nativeElement;
    if (dialog.open) return;
    this.dialogEvents?.abort();
    dialog.style.removeProperty('--visual-viewport-height');
    dialog.style.removeProperty('top');
    dialog.scrollTop = 0;
  }
}
