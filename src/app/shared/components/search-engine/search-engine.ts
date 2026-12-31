import { afterNextRender, Component, computed, DestroyRef, ElementRef, inject, Injector, input, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import {
  mockFeatured,
  mockHistory,
  SearchService,
} from '../../../services/search-service';
import { BottomSheet } from '../overlays/bottom-sheet/bottom-sheet';
import { SpriteSvgIcon } from '../basics/sprite-svg-icon/sprite-svg-icon';
import { SearchDialog } from './search-dialog/search-dialog';
import { SearchCombobox } from './search-suggestions/search-combobox';
import { SearchSuggestions } from './search-suggestions/search-suggestions';
import { VisualSearch } from './visual-search/visual-search';

@Component({
  host: {
    '(keydown.escape)': 'bottomSheetVisualOpen() || dismissBottomSheet()',
    '(document:pointerdown)': 'onPointerDown($event)',
    '(focusout)': 'onFocusOut($event)',
  },
  imports: [BottomSheet, SpriteSvgIcon, SearchCombobox, SearchSuggestions, SearchDialog, VisualSearch],
  selector: 'search-engine',
  styleUrl: './search-engine.css',
  templateUrl: './search-engine.html',
})
export class SearchEngine {
  query = signal('');
  history = signal(mockHistory);
  readonly featured = input(mockFeatured);
  readonly remoteMatches = input<string[]>([]);
  protected selectedImage = signal<File | null>(null);

  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly search = inject(SearchService).createSearch(this);

  private readonly inputField = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly dialog = viewChild(SearchDialog);

  private readonly visualSearchTrigger = viewChild<ElementRef<HTMLButtonElement>>('visualSearchTrigger');

  protected readonly useDialog = signal(true);
  protected readonly useBottomSheet = signal(false);

  protected readonly anchored = signal<'search-suggestions' | 'visual-search' | null>(null);

  protected readonly anchoredVisualOpen = computed(
    () => !this.useBottomSheet() && this.anchored() === 'visual-search',
  );

  protected readonly bottomSheetVisualOpen = computed(
    () => this.useBottomSheet() && this.anchored() === 'visual-search',
  );

  constructor() {
    const injector = inject(Injector);
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const bottomSheetQuery = window.matchMedia('(width < 30rem)');

      const updateVisualSearchLayout = () => this.useBottomSheet.set(bottomSheetQuery.matches);
      updateVisualSearchLayout();
      bottomSheetQuery.addEventListener('change', updateVisualSearchLayout);
      destroyRef.onDestroy(() =>
        bottomSheetQuery.removeEventListener('change', updateVisualSearchLayout),
      );

      const searchDialogQuery = window.matchMedia('(width < 45rem)');

      const updateSearchInputMode = () => {
        const useDialog = searchDialogQuery.matches;
        const field = this.inputField().nativeElement;
        const transferFocus = useDialog ? field.matches(':focus') : this.dialog()?.isOpen();

        if (this.anchored() !== 'visual-search') this.anchored.set(null);
        this.useDialog.set(useDialog);
        if (!transferFocus) return;

        afterNextRender(
          () => {
            if (useDialog !== this.useDialog()) return;
            if (!useDialog) {
              field.focus({ preventScroll: true });
            } else if (field.matches(':focus')) {
              this.openSearchDialog();
            }
          },
          { injector },
        );
      };
      updateSearchInputMode();
      searchDialogQuery.addEventListener('change', updateSearchInputMode);
      destroyRef.onDestroy(() =>
        searchDialogQuery.removeEventListener('change', updateSearchInputMode),
      );
    });
  }

  protected submitQuery(text: string) {
    const q = text.trim();
    if (!q) return;

    this.query.set(q);
    this.anchored.set(null);
    void this.router.navigate(['/search'], { queryParams: { q } });
  }

  protected openSearch(event: Event) {
    if (this.useDialog()) {
      event.preventDefault();
      this.openSearchDialog();
    } else {
      this.anchored.set('search-suggestions');
    }
  }

  private openSearchDialog() {
    this.anchored.set(null);
    this.dialog()?.open();
  }

  protected closeSuggestions() {
    if (this.anchored() === 'search-suggestions') this.anchored.set(null);
  }

  protected toggleVisualSearch(button: HTMLButtonElement) {
    if (!this.useBottomSheet()) {
      button.focus({ preventScroll: true });
    }
    this.anchored.update((anchored) => (anchored === 'visual-search' ? null : 'visual-search'));
  }

  protected dismissBottomSheet() {
    if (!this.anchored()) return;
    if (this.anchored() === 'visual-search') {
      if (this.anchoredVisualOpen()) this.visualSearchTrigger()?.nativeElement.focus({ preventScroll: true });
      this.anchored.set(null);
      return;
    }
    this.inputField().nativeElement.focus();
    this.anchored.set(null);
  }

  protected onPointerDown(event: PointerEvent) {
    if (this.bottomSheetVisualOpen()) return;
    if (
      this.anchored() === 'visual-search' &&
      !event.composedPath().includes(this.host.nativeElement)
    ) {
      this.anchored.set(null);
    }
  }

  protected onFocusOut(event: FocusEvent) {
    if (this.bottomSheetVisualOpen()) return;
    /** Safari can blur the trigger before its click */
    if (this.anchored() === 'visual-search' && !event.relatedTarget) return;
    if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) {
      this.anchored.set(null);
    }
  }
}
