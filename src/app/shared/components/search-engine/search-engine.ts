import { afterNextRender, Component, DestroyRef, ElementRef, inject, Injector, input, signal, viewChild } from '@angular/core';
import { mockFeatured, mockHistory, SearchService } from '../../../services/search-service';
import { Icon } from '../icon/icon';
import { SearchDialog } from './search-dialog/search-dialog';
import { SearchPanel } from './search-panel/search-panel';
import { FormsModule } from '@angular/forms';

@Component({
  host: {
    '(keydown.escape)': 'dismiss()',
    '(focusout)': 'onFocusOut($event)',
  },
  imports: [Icon, SearchPanel, SearchDialog, FormsModule],
  selector: 'search-engine',
  styleUrl: './search-engine.css',
  templateUrl: './search-engine.html',
})
export class SearchEngine {
  query = signal('');
  history = signal(mockHistory);
  protected readonly useDialog = signal(true);

  readonly featured = input(mockFeatured);
  readonly remoteMatches = input<string[]>([]);
  protected readonly panelOpen = signal(false);

  protected readonly search = inject(SearchService).createSearch(this);

  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly dialog = viewChild(SearchDialog);

  constructor() {
    const injector = inject(Injector);
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const viewport = window.matchMedia('(width >= 50rem)');
      const update = () => {
        const useDialog = !viewport.matches;
        const field = this.field().nativeElement;
        const transferFocus = useDialog ? field.matches(':focus') : this.dialog()?.isOpen();

        this.panelOpen.set(false);
        this.useDialog.set(useDialog);
        if (!transferFocus) return;

        afterNextRender(
          () => {
            if (useDialog !== this.useDialog()) return;
            if (!useDialog) {
              field.focus({ preventScroll: true });
            } else if (field.matches(':focus')) {
              this.openDialog();
            }
          },
          { injector },
        );
      };
      update();
      viewport.addEventListener('change', update);
      destroyRef.onDestroy(() => viewport.removeEventListener('change', update));
    });
  }

  protected open() {
    if (this.useDialog()) {
      this.openDialog();
    } else {
      this.panelOpen.set(true);
    }
  }

  protected openDialog() {
    this.dialog()?.open();
  }

  protected dismiss() {
    if (!this.panelOpen()) return;
    this.field().nativeElement.focus();
    this.panelOpen.set(false);
  }

  protected onFocusOut(event: FocusEvent) {
    if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) {
      this.panelOpen.set(false);
    }
  }
}
