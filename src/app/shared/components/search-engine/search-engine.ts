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

  isExpanded = model(false);

  inputText = signal<string>('');

  isFocused = signal(false);

  emptyInput = computed(() => this.inputText() === '');

  clearInput = () => this.inputText.set('');

  expand(searchInput: HTMLInputElement): void {
    this.isExpanded.set(true);
    // Reveal and focus within the same tap so iOS can open the keyboard.
    this.changeDetector.detectChanges();
    searchInput.focus({ preventScroll: true });
  }

  readonly expandableRef
    = viewChild<ElementRef<HTMLDivElement>>('expandableSearchEngineRef');

  private readonly collapseOnOutsideClick = effect((onCleanup) => {
    const expandable = this.expandableRef()?.nativeElement;
    if (!expandable || !this.isExpanded()) {
      return;
    }

    const unlisten = this.renderer.listen(
      'document',
      'click',
      (event: MouseEvent) => {
        if (!event.composedPath().includes(expandable)) {
          this.isExpanded.set(false);
        }
      },
      { capture: true },
    );

    onCleanup(unlisten);
  });
}
