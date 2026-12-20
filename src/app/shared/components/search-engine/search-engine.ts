import {
  ChangeDetectorRef,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  model,
  Renderer2,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Icon } from '../icon/icon';

@Component({
  imports: [Icon, FormsModule],
  selector: 'search-engine',
  styleUrl: './search-engine.css',
  templateUrl: './search-engine.html',
})
export class SearchEngine {
  private readonly renderer = inject(Renderer2);
  private readonly changeDetector = inject(ChangeDetectorRef);

  type = input<'button' | 'default'>('default');
  styleClass = input<string>('');

  expanded = model(false);

  inputText = signal<string>('');

  isFocused = signal(false);

  emptyInput = computed(() => this.inputText() === '');

  clearInput = () => this.inputText.set('');

  protected submit(event: Event, trigger: HTMLButtonElement): void {
    if (event instanceof KeyboardEvent && event.isComposing) return;

    event.preventDefault();
    this.expanded.set(false);
    this.changeDetector.detectChanges();
    trigger.focus({ preventScroll: true });
  }

  expand(searchInput: HTMLInputElement): void {
    this.expanded.set(true);

    this.changeDetector.detectChanges();
    this.focusExpandedInput(searchInput);
  }

  protected focusExpandedInput(searchInput: HTMLInputElement): void {
    // iOS Safari can pan to a fixed input as the keyboard opens despite preventScroll.
    if (CSS.supports('-webkit-touch-callout', 'none') && !searchInput.matches(':focus')) {
      searchInput.style.opacity = '0';
      requestAnimationFrame(() => searchInput.style.removeProperty('opacity'));
    }
    searchInput.focus({ preventScroll: true });
  }

  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('expandableSearchEngineInput');
  private readonly clearButton = viewChild<ElementRef<HTMLButtonElement>>('clearButton');

  constructor() {
    effect((onCleanup) => {
      const expanded = this.expanded();
      const searchInput = this.searchInput()?.nativeElement;
      const clearButton = this.clearButton()?.nativeElement;

      if (!searchInput || !clearButton || !expanded) {
        return;
      }

      const unlisten = this.renderer.listen(
        'document',
        'click',
        (event: MouseEvent) => {
          const path = event.composedPath();
          if (!path.includes(searchInput) && !path.includes(clearButton)) {
            this.expanded.set(false);
          }
        },
        { capture: true },
      );

      onCleanup(unlisten);
    });
  }
}
