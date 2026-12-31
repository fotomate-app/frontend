import { DatePicker, DateRange } from '../../shared/components/date-picker/date-picker';
import { afterNextRender, Component, computed, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { SearchGrid } from '../../shared/components/search-grid/search-grid';
import { SearchEngine } from '../../shared/components/search-engine/search-engine';
import { Button } from '../../shared/components/basics/button/button';
import { SpriteSvgIcon } from '../../shared/components/basics/sprite-svg-icon/sprite-svg-icon';
import { emptyCriteria, SearchFilters } from '../../shared/components/search-filters/search-filters';
import { injectNavBarState, setDefaultNavBar } from '../../shared/components/nav-bar/nav-bar';

@Component({
  imports: [DatePicker, SearchGrid, SearchEngine, Button, SpriteSvgIcon, SearchFilters],
  selector: 'app-search',
  styleUrl: './search.css',
  templateUrl: './search.html',
})
export class Search {
  private readonly navBarState = injectNavBarState();

  private readonly toolbar = viewChild.required<ElementRef<HTMLElement>>('toolbar');
  protected readonly toolbarBottom = signal<number | null>(null);
  protected readonly criteria = signal(emptyCriteria());
  protected readonly hasFilters = computed(() => {
    const filters = this.criteria();
    return (
      !!filters.location ||
      filters.flexible ||
      filters.useRange ||
      filters.minimum !== null ||
      filters.maximum !== null ||
      filters.rating !== null
    );
  });

  protected setDate(date: Date | null): void {
    this.criteria.update((filters) => ({ ...filters, date }));
  }

  protected setRange(range: DateRange): void {
    this.criteria.update((filters) => ({ ...filters, range }));
  }

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      setDefaultNavBar(this.navBarState, { position: 'fixed' })

      const toolbar = this.toolbar().nativeElement;
      const measure = () => this.toolbarBottom.set(toolbar.getBoundingClientRect().bottom);
      measure();

      const observer = new ResizeObserver(measure);
      observer.observe(toolbar, { box: 'border-box' });
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }
}
