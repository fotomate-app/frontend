import { Component, inject, input } from '@angular/core';
import type { AccordionItem } from './accordion-item';

@Component({
  selector: 'accordion, ul[fAccordion]',
  template: '<ng-content />',
  host: { style: 'display: block' },
})
export class Accordion {
  private readonly parent = inject(Accordion, { optional: true, skipSelf: true });
  readonly multiple = input(false);
  readonly collapseDescendants = input(false);
  readonly scrollContainer = input<HTMLElement | null>(null);
  readonly stagger = input(false);
  private readonly expandedItems = new Set<AccordionItem>();

  get container(): HTMLElement | null {
    return this.scrollContainer() ?? this.parent?.container ?? null;
  }

  collapseAll(): void {
    for (const item of this.expandedItems) item.collapse();
  }

  update(item: AccordionItem, opening: boolean): void {
    if (!opening) {
      this.expandedItems.delete(item);
      return;
    }
    // Native details grouping would hide the previous panel before its exit animation.
    if (!this.multiple()) {
      for (const sibling of this.expandedItems) {
        if (sibling !== item) sibling.collapse();
      }
    }
    this.expandedItems.add(item);
  }
}
