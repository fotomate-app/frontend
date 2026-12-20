import {
  afterNextRender,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injectable,
  Injector,
  signal,
} from '@angular/core';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  injectNavBarState,
  setDefaultNavBar,
  setMinimalNavBar,
  updateHideNavBar,
} from '../../shared/components/nav-bar/nav-bar';

gsap.registerPlugin(ScrollTrigger);

@Injectable()
export class HomeNavBar {
  private readonly injector = inject(Injector);
  private readonly navBarState = injectNavBarState();

  private readonly keepNavBarVisible = signal(false);
  private readonly canHideNavBar = computed(() => {
    const state = this.navBarState();
    return (
      !this.keepNavBarVisible() &&
      state.position === 'fixed' &&
      !(state.type === 'minimal' && state.searchEngineExpanded) &&
      !state.hasOpenPopover &&
      !state.isHovered
    );
  });

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef);
    const destroyRef = inject(DestroyRef);

    setDefaultNavBar(this.navBarState);

    afterNextRender(() => {
      const context = gsap.context(() => this.setupScrollEvents(), host.nativeElement);
      destroyRef.onDestroy(() => context.revert());
    });
  }

  private setupScrollEvents() {
    const hideOnScrollTimer = this.createHideTimer();

    const keepVisibleOnImmersionEnterTimer = gsap
      .delayedCall(2, () => {
        this.keepNavBarVisible.set(false);
        if (this.canHideNavBar()) updateHideNavBar(this.navBarState, true);
      })
      .pause();

    ScrollTrigger.create({
      trigger: '.immersion',
      start: 'top top',
      end: 'max',
      onEnter: () => {
        setMinimalNavBar(this.navBarState, { position: 'fixed', appearance: 'glass' });
        this.keepNavBarVisible.set(true);
        keepVisibleOnImmersionEnterTimer.restart(true);
      },
      onLeaveBack: () => {
        keepVisibleOnImmersionEnterTimer.pause();
        this.keepNavBarVisible.set(false);
        setDefaultNavBar(this.navBarState);
      },
      onUpdate: ({ direction }) => {
        if (!this.canHideNavBar()) return;
        this.handleHideOnScroll(direction, hideOnScrollTimer);
      },
    });
  }

  private createHideTimer() {
    const timer = gsap
      .delayedCall(2, () => updateHideNavBar(this.navBarState, true))
      .pause();

    effect(
      () => {
        if (this.canHideNavBar()) {
          timer.restart(true);
          return;
        }

        timer.pause();
        updateHideNavBar(this.navBarState, false);
      },
      { injector: this.injector },
    );

    return timer;
  }

  private handleHideOnScroll(direction: number, timer: gsap.core.Tween) {
    const scrollingDown = direction === 1;
    updateHideNavBar(this.navBarState, scrollingDown);

    if (scrollingDown) {
      timer.pause();
    } else {
      timer.restart(true);
    }
  }
}
