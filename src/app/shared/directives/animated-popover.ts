import { afterNextRender, Injector, Directive, ElementRef, inject, OnDestroy } from '@angular/core';

@Directive({
  selector: '[animatedPopover]',
  exportAs: 'animatedPopover',
  host: { popover: 'manual' },
})
export class AnimatedPopover implements OnDestroy {
  private readonly panel = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private resize?: Animation;
  private animation?: Animation;
  private trigger?: HTMLButtonElement;

  contains(event: Event): boolean {
    const path = event.composedPath();
    return path.includes(this.panel) || (!!this.trigger && path.includes(this.trigger));
  }

  show(trigger: HTMLButtonElement): void {
    this.trigger = trigger;
    this.panel.inert = false;
    const reopening = this.panel.matches(':popover-open');
    if (!reopening) this.panel.showPopover({ source: trigger });
    this.fade(reopening ? getComputedStyle(this.panel).opacity : '0', 1);
  }

  switchContent(trigger: HTMLButtonElement): void {
    this.trigger = trigger;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const from = this.panel.getBoundingClientRect().height;
    this.resize?.cancel();
    afterNextRender(() => {
      if (this.trigger !== trigger || this.panel.inert) return;
      const to = this.panel.getBoundingClientRect().height;
      this.resize = this.panel.animate(
        [{ height: from + 'px', overflow: 'clip' }, { height: to + 'px', overflow: 'clip' }],
        { duration: 180, easing: 'ease-out' },
      );
    }, { injector: this.injector });
  }

  close(restoreFocus = false): void {
    if (restoreFocus || this.panel.contains(this.panel.ownerDocument.activeElement)) {
      this.trigger?.focus({ preventScroll: true });
    }
    this.panel.inert = true;
    this.fade(getComputedStyle(this.panel).opacity, 0);
  }

  private fade(from: string, to: 0 | 1): void {
    this.animation?.cancel();
    this.animation = undefined;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || Number(from) === to) {
      if (!to) this.panel.hidePopover();
      return;
    }

    // Keep the panel in the top layer until the fade finishes, including on Safari.
    const animation = this.panel.animate([{ opacity: from }, { opacity: to }], {
      duration: to ? 200 : 150,
      easing: to ? 'ease-out' : 'ease-in',
      fill: 'forwards',
    });
    this.animation = animation;
    animation.onfinish = () => {
      if (this.animation !== animation) return;
      if (!to) this.panel.hidePopover();
      animation.cancel();
      this.animation = undefined;
    };
  }

  ngOnDestroy(): void {
    this.resize?.cancel();
    this.animation?.cancel();
    this.animation = undefined;
  }
}
