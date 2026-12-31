import {
  afterRenderEffect, Component, contentChildren, DestroyRef, ElementRef, inject, input, model, viewChild,
} from '@angular/core';
import { gsap } from 'gsap';
import { SpriteSvgIcon } from '../sprite-svg-icon/sprite-svg-icon';
import { Accordion } from './accordion';

@Component({
  selector: 'details[fAccordionItem]',
  imports: [SpriteSvgIcon],
  styleUrl: './accordion-item.css',
  template: `
    <summary #summary (click)="toggle($event)" [attr.aria-disabled]="disabled() || null">
      @if (icon(); as name) {
        <svg [icon]="name" />
      }
      <ng-content select="[accordionLabel]" />
      {{ label() }}
    </summary>
    <div #panel><ng-content /></div>
  `,
})
export class AccordionItem {
  readonly label = input('');
  readonly icon = input<string>();
  readonly expanded = model(false);
  readonly disabled = input(false);
  readonly scrollToEnd = input(false);

  private readonly group = inject(Accordion);
  private readonly descendants = contentChildren(AccordionItem, { descendants: true });
  private readonly details = inject<ElementRef<HTMLDetailsElement>>(ElementRef).nativeElement;
  private readonly summary = viewChild.required<ElementRef<HTMLElement>>('summary');
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private timeline?: gsap.core.Timeline;
  private presented = false;

  constructor() {
    afterRenderEffect(() => this.present(this.expanded()));
    inject(DestroyRef).onDestroy(() => {
      this.timeline?.kill();
      this.group.update(this, false);
    });
  }

  protected toggle(event: MouseEvent): void {
    event.preventDefault();
    if (!this.disabled()) this.setExpanded(!this.expanded());
  }

  collapse(): void {
    this.setExpanded(false);
  }

  private setExpanded(opening: boolean): void {
    this.expanded.set(opening);
    this.present(opening);
  }

  private present(opening: boolean): void {
    if (this.presented === opening) return;
    this.presented = opening;
    this.group.update(this, opening);

    const panel = this.panel().nativeElement;
    if (!opening && panel.contains(panel.ownerDocument.activeElement)) {
      this.summary().nativeElement.focus({ preventScroll: true });
    }
    if (!opening && this.group.collapseDescendants()) {
      for (const item of this.descendants()) {
        if (item.expanded()) item.collapse();
      }
    }
    this.animate(panel, opening);
  }

  private animate(panel: HTMLElement, opening: boolean): void {
    this.timeline?.kill();
    const details = this.details;
    const container = this.group.container;
    const scrollTarget = (element: HTMLElement) => this.scrollToEnd()
      ? element.scrollHeight - element.clientHeight
      : element.scrollTop + Math.max(0,
          panel.getBoundingClientRect().bottom - element.getBoundingClientRect().bottom,
        );
    const angle = opening ? '225deg' : '45deg';
    const child = panel.firstElementChild;
    const content = panel.childElementCount === 1 && child?.matches('ul, ol') ? child : panel;
    const items = this.group.stagger() && content.children.length ? Array.from(content.children) : [panel];
    const duration = this.group.stagger() ? items.length * 0.1 : 0.25;
    const staggerDuration = duration * 0.4;
    const itemDuration = duration - staggerDuration;
    const reset = () => {
      panel.inert = false;
      gsap.set(panel, { clearProps: 'height,overflow' });
      gsap.set(items, { clearProps: 'transform,opacity' });
      this.timeline = undefined;
    };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      reset();
      details.open = opening;
      details.style.setProperty('--accordion-chevron-angle', angle);
      if (opening && container) container.scrollTop = scrollTarget(container);
      return;
    }

    const timeline = gsap.timeline({ defaults: { ease: 'power2.out' } });
    this.timeline = timeline;
    timeline.to(details, {
      '--accordion-chevron-angle': angle, duration, ease: opening ? 'power2.out' : 'power2.inOut',
    }, 0);

    if (!opening) {
      panel.inert = true;
      timeline
        .to(items, {
          y: -16, opacity: 0, duration: itemDuration, stagger: { amount: staggerDuration, from: 'end' },
        }, 0)
        .to(panel, { height: 0, overflow: 'clip', duration, ease: 'power2.inOut' }, 0)
        .eventCallback('onComplete', () => {
          details.open = false;
          reset();
        });
      return;
    }

    if (!panel.inert) gsap.set(items, { x: 12, opacity: 0 });
    panel.inert = false;
    details.open = true;
    gsap.set(panel, { clearProps: 'height,overflow' });
    if (container) {
      timeline.to(container, {
        scrollTop: scrollTarget(container), duration: staggerDuration, overwrite: 'auto',
      }, 0);
    }
    timeline
      .to(items, { x: 0, y: 0, opacity: 1, duration: itemDuration, stagger: { amount: staggerDuration } }, 0)
      .eventCallback('onComplete', reset);
  }
}
