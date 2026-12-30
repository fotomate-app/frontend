import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  inject,
  model,
  signal,
  viewChild,
  type WritableSignal,
} from '@angular/core';
import { gsap } from 'gsap';
import { AnimatedPopover } from '../../directives/animated-popover';
import { ThemeService } from '../../../services/theme-service';
import { NavigationStart, Router, ROUTER_OUTLET_DATA, RouterLink } from '@angular/router';
import { SpriteSvgIcon } from '../sprite-svg-icon/sprite-svg-icon';
import { IconToggleButton } from '../icon-toggle-button/icon-toggle-button';
import { DraggableSheet } from '../draggable-sheet/draggable-sheet';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

export type NavBarState = NavBarBaseState & NavBarAppearance;

type NavBarOverrides = Partial<Pick<NavBarBaseState, 'position' | 'isHidden'>> &
  (NavBarAppearance | { appearance?: never; backgroundColor?: never });

interface NavBarBaseState {
  type: NavBarType;
  position: NavBarPosition;
  isHidden: boolean;
  hasOpenPopover: boolean;
  isHovered: boolean;
}

type NavBarPosition = 'fixed' | 'absolute' | 'sticky';

type NavBarType = 'default' | 'minimal';

type NavBarAppearance =
  | { appearance: 'glass' | 'transparent'; backgroundColor?: never }
  | { appearance: 'solid'; backgroundColor: string };

type NavView = 'shortcuts' | 'account';

@Component({
  imports: [AnimatedPopover, SpriteSvgIcon, RouterLink, IconToggleButton, DraggableSheet],
  selector: 'nav-bar',
  host: {
    role: 'navigation',
    '[attr.data-nav-type]': 'state().type',
    '[attr.data-nav-position]': 'state().position',
    '[attr.data-nav-appearance]': 'state().appearance',
    '[attr.data-nav-hidden]': "state().isHidden ? '' : undefined",
    '[style.background-color]': 'backgroundColor()',
    '(mouseenter)': 'setHover()',
    '(mouseleave)': 'unsetHover()',
    '(document:scroll)': 'closePopover()',
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'onEscape($event)',
  },
  styleUrl: './nav-bar.css',
  templateUrl: './nav-bar.html',
})
export class NavBar {
  private readonly router = inject(Router);
  private readonly themeService = inject(ThemeService);

  state = model.required<NavBarState>();

  protected readonly useSheetMenu = signal(false);

  protected onPopoverWheel(event: WheelEvent): void {
    if (event.ctrlKey || !event.deltaY || !event.cancelable) return;

    const panel = event.currentTarget as HTMLElement;
    const limit = panel.scrollHeight - panel.clientHeight;
    const atEdge = event.deltaY < 0 ? panel.scrollTop <= 0 : panel.scrollTop >= limit - 1;
    if (limit <= 0 || atEdge) event.preventDefault();
  }

  constructor() {
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => {
      for (const timeline of this.settingsTimelines.values()) timeline.kill();
    });

    afterNextRender(() => {
      const sheetMenuQuery = window.matchMedia('(width < 45rem)');

      const updateMenuLayout = () => {
        if (sheetMenuQuery.matches === this.useSheetMenu()) return;
        this.closePopover();
        this.useSheetMenu.set(sheetMenuQuery.matches);
      };
      updateMenuLayout();
      sheetMenuQuery.addEventListener('change', updateMenuLayout);
      destroyRef.onDestroy(() => sheetMenuQuery.removeEventListener('change', updateMenuLayout));
    });

    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationStart),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        this.closePopover();
        void this.sheet()?.close();
      });
  }

  protected readonly activeRouteName = computed<string>(() => {
    if (!this.router.lastSuccessfulNavigation()) return '';
    let route = this.router.routerState.snapshot.root;
    while (route.firstChild) route = route.firstChild;
    return route.data['label'] ?? '';
  });

  activeTheme = this.themeService.active;
  toggleTheme = this.themeService.toggleTheme;

  isDarkTheme = computed(() => this.activeTheme() === 'dark');

  protected readonly locales = [
    { label: 'English', code: 'EN', flag: 'gb' },
    { label: 'Français', code: 'FR', flag: 'fr' },
    { label: 'Deutsch', code: 'DE', flag: 'de' },
    { label: 'Español', code: 'ES', flag: 'es' },
    { label: 'Italiano', code: 'IT', flag: 'it' },
  ];
  protected readonly locale = signal(this.locales[0]);

  protected readonly backgroundColor = computed(() => {
    const state = this.state();
    return state.appearance === 'solid' ? state.backgroundColor : undefined;
  });

  private readonly popover = viewChild(AnimatedPopover);
  private readonly sheet = viewChild(DraggableSheet);


  // Keep the last content mounted during the closing fade.
  protected readonly viewContent = signal<NavView>('shortcuts');
  protected readonly activeView = computed(() =>
    this.state().hasOpenPopover ? this.viewContent() : null,
  );

  private readonly settingsTimelines = new Map<HTMLDetailsElement, gsap.core.Timeline>();

  protected toggleSettings(
    event: MouseEvent,
    container: HTMLElement,
    settings: HTMLDetailsElement,
    group?: HTMLUListElement,
  ): void {
    event.preventDefault();
    const opening =
      !settings.open || settings.querySelector<HTMLUListElement>(':scope > ul')!.inert;
    // Native details grouping would hide the previous section before its exit animation.
    if (opening && group) {
      for (const sibling of group.querySelectorAll<HTMLDetailsElement>(
        ':scope > li > details[open]',
      )) {
        if (
          sibling !== settings &&
          !sibling.querySelector<HTMLUListElement>(':scope > ul')!.inert
        ) {
          this.animateSettings(container, sibling, false);
        }
      }
    }
    this.animateSettings(container, settings, opening);
  }

  private animateSettings(
    container: HTMLElement,
    settings: HTMLDetailsElement,
    opening: boolean,
  ): void {
    this.settingsTimelines.get(settings)?.kill();
    const list = settings.querySelector<HTMLUListElement>(':scope > ul')!;
    const scrollTarget = () =>
      settings.classList.contains('settings')
        ? container.scrollHeight - container.clientHeight
        : container.scrollTop +
          Math.max(
            0,
            list.getBoundingClientRect().bottom - container.getBoundingClientRect().bottom,
          );
    const chevronAngle = opening ? '225deg' : '45deg';
    const items = Array.from(list.children);
    const duration = items.length * 0.1;
    const staggerDuration = duration * 0.4;
    const itemDuration = duration - staggerDuration;
    const reset = () => {
      list.inert = false;
      gsap.set(list, { clearProps: 'height,overflow' });
      gsap.set(items, { clearProps: 'transform,opacity' });
      this.settingsTimelines.delete(settings);
    };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      reset();
      settings.open = opening;
      settings.style.setProperty('--settings-chevron-angle', chevronAngle);
      if (opening) container.scrollTop = scrollTarget();
      return;
    }

    const timeline = gsap.timeline({ defaults: { ease: 'power2.out' } });
    this.settingsTimelines.set(settings, timeline);
    timeline.to(
      settings,
      {
        '--settings-chevron-angle': chevronAngle,
        duration,
        ease: opening ? 'power2.out' : 'power2.inOut',
      },
      0,
    );
    if (!opening) {
      list.inert = true;
      timeline
        .to(
          items,
          {
            y: -16,
            opacity: 0,
            duration: itemDuration,
            stagger: { amount: staggerDuration, from: 'end' },
          },
          0,
        )
        .to(list, { height: 0, overflow: 'clip', duration, ease: 'power2.inOut' }, 0)
        .eventCallback('onComplete', () => {
          settings.open = false;
          reset();
        });
      return;
    }

    if (!list.inert) gsap.set(items, { x: 12, opacity: 0 });
    list.inert = false;
    settings.open = true;
    gsap.set(list, { clearProps: 'height,overflow' });
    timeline
      .to(container, { scrollTop: scrollTarget(), duration: staggerDuration, overwrite: 'auto' }, 0)
      .to(
        items,
        { x: 0, y: 0, opacity: 1, duration: itemDuration, stagger: { amount: staggerDuration } },
        0,
      )
      .eventCallback('onComplete', reset);
  }

  protected togglePopover(event: MouseEvent, view: NavView, trigger: HTMLButtonElement): void {
    event.preventDefault();
    const current = this.activeView();
    if (current === view) {
      this.closePopover();
      return;
    }
    this.viewContent.set(view);
    if (current) {
      this.popover()?.switchContent(trigger);
      return;
    }
    this.popover()?.show(trigger);
    this.state.update((state) => ({ ...state, hasOpenPopover: true }));
  }

  protected onDocumentClick(event: MouseEvent): void {
    if (this.activeView() && !this.popover()?.contains(event)) this.closePopover();
  }

  protected onEscape(event: Event): void {
    if (!event.defaultPrevented && this.activeView()) {
      event.preventDefault();
      this.closePopover(true);
    }
  }

  protected closePopover(restoreFocus = false): void {
    if (!this.activeView()) return;
    this.popover()?.close(restoreFocus);
    this.state.update((state) => ({ ...state, hasOpenPopover: false }));
  }

  setHover(): void {
    this.state.update((s) => ({ ...s, isHovered: true }));
  }

  unsetHover(): void {
    this.state.update((s) => ({ ...s, isHovered: false }));
  }
}

export function injectNavBarState() {
  const data = inject(ROUTER_OUTLET_DATA)() as { navBarState: WritableSignal<NavBarState> };
  return data.navBarState;
}

export function setDefaultNavBar(
  navBarState: WritableSignal<NavBarState>,
  overrides: NavBarOverrides = {},
) {
  navBarState.set({ ...defaultState, ...overrides, type: 'default' });
}

export function setMinimalNavBar(
  navBarState: WritableSignal<NavBarState>,
  overrides: NavBarOverrides = {},
) {
  navBarState.set({ ...minimalState, ...overrides, type: 'minimal' });
}

export function updateHideNavBar(
  navBarState: WritableSignal<NavBarState>,
  isHidden: boolean,
) {
  navBarState.update((state) => (state.isHidden === isHidden ? state : { ...state, isHidden: isHidden }));
}

const baseState = {
  isHovered: false,
  isHidden: false,
  hasOpenPopover: false,
  position: 'absolute',
} satisfies Omit<NavBarBaseState, 'type'>;

export const defaultState = {
  ...baseState,
  type: 'default',
  appearance: 'transparent',
} satisfies NavBarState;

export const minimalState = {
  ...baseState,
  type: 'minimal',
  appearance: 'transparent',
} satisfies NavBarState;

