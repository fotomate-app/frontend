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
import { SearchPanel } from '../search-panel/search-panel';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'search-dialog',
  imports: [Icon, FormsModule, SearchPanel],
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
    if (!field.matches(':focus')) field.focus();
    const end = field.value.length;
    field.setSelectionRange(end, end);

    this.dialogEvents?.abort();
    this.dialogEvents = new AbortController();
    const { signal } = this.dialogEvents;
    preventScrollChaining(dialog, signal);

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

  protected onScroll() {
    if (this.input().matches(':focus')) {
      // this.input().blur();
    }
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
