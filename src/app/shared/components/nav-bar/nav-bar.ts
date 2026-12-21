import { NgOptimizedImage } from '@angular/common';
import { Component, computed, inject, model, signal, type WritableSignal } from '@angular/core';
import { AnimatedPopover } from '../../directives/animated-popover';
import { ThemeService } from '../../../services/theme-service';
import { ROUTER_OUTLET_DATA, Router, RouterLink } from '@angular/router';
import { Icon } from '../icon/icon';
import { iconToggle } from '../icon-toggle/icon-toggle';

@Component({
  imports: [AnimatedPopover, Icon, RouterLink, iconToggle, NgOptimizedImage],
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

  protected readonly activeRouteName = computed<string>(() => {
    if (!this.router.lastSuccessfulNavigation()) return '';
    return this.router.routerState.snapshot.root.firstChild?.data['label'] ?? '';
  });

  activeTheme = this.themeService.active;
  toggleTheme = this.themeService.toggleTheme;

  isDarkTheme = computed(() => this.activeTheme() === 'dark')


  protected readonly locales = [
    { label: 'English', code: 'EN', flag: 'gb' },
    { label: 'Français', code: 'FR', flag: 'fr' },
    { label: 'Deutsch', code: 'DE', flag: 'de' },
    { label: 'Español', code: 'ES', flag: 'es' },
    { label: 'Italiano', code: 'IT', flag: 'it' },
  ];
  protected readonly locale = signal(this.locales[0]);

  protected readonly currency = signal('GBP');
  protected readonly currencySymbol = computed(() => {
    const currency = this.currency();
    const symbol = new Intl.NumberFormat('en', {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
    }).formatToParts(0).find(part => part.type === 'currency')?.value;
    return symbol === currency ? undefined : symbol;
  });

  protected readonly backgroundColor = computed(() => {
    const state = this.state();
    return state.appearance === 'solid' ? state.backgroundColor : undefined;
  });

  protected readonly activePopover = signal<AnimatedPopover | null>(null);

  protected togglePopover(event: MouseEvent, panel: AnimatedPopover, trigger: HTMLButtonElement): void {
    // Keep the native trigger association, but control when the top layer changes.
    event.preventDefault();
    const current = this.activePopover();
    if (current === panel) {
      this.closePopover();
      return;
    }
    current?.close();
    panel.show(trigger);
    this.activePopover.set(panel);
    this.state.update(state => ({ ...state, hasOpenPopover: true }));
  }

  protected onDocumentClick(event: MouseEvent): void {
    const panel = this.activePopover();
    if (panel && !panel.contains(event)) this.closePopover();
  }

  protected onEscape(event: Event): void {
    if (!event.defaultPrevented && this.activePopover()) {
      event.preventDefault();
      this.closePopover(true);
    }
  }

  protected closePopover(restoreFocus = false): void {
    const panel = this.activePopover();
    if (!panel) return;
    panel.close(restoreFocus);
    this.activePopover.set(null);
    this.state.update(state => ({ ...state, hasOpenPopover: false }));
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

export type NavBarState = NavBarBaseState & NavBarAppearance;

type NavBarOverrides = Partial<Pick<NavBarBaseState, 'position' | 'isHidden'>> &
  (NavBarAppearance | { appearance?: never });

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
  | { appearance: 'glass' }
  | { appearance: 'transparent' }
  | { appearance: 'solid'; backgroundColor: string };

