import { NgOptimizedImage } from '@angular/common';
import { Component, computed, inject, model, signal, viewChild, type WritableSignal } from '@angular/core';
import { AnimatedPopover } from '../../directives/animated-popover';
import { ThemeService } from '../../../services/theme-service';
import { ROUTER_OUTLET_DATA, Router, RouterLink } from '@angular/router';
import { Icon } from '../icon/icon';
import { iconToggle } from '../icon-toggle/icon-toggle';

type NavPanel = 'shortcuts' | 'account';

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

  private readonly popover = viewChild.required(AnimatedPopover);
  // Keep the last content mounted during the closing fade.
  protected readonly panelContent = signal<NavPanel>('shortcuts');
  protected readonly activePanel = computed(() => this.state().hasOpenPopover ? this.panelContent() : null);

  protected togglePopover(event: MouseEvent, panel: NavPanel, trigger: HTMLButtonElement): void {
    event.preventDefault();
    const current = this.activePanel();
    if (current === panel) {
      this.closePopover();
      return;
    }
    this.panelContent.set(panel);
    if (current) {
      this.popover().switchContent(trigger);
      return;
    }
    this.popover().show(trigger);
    this.state.update(state => ({ ...state, hasOpenPopover: true }));
  }

  protected onDocumentClick(event: MouseEvent): void {
    if (this.activePanel() && !this.popover().contains(event)) this.closePopover();
  }

  protected onEscape(event: Event): void {
    if (!event.defaultPrevented && this.activePanel()) {
      event.preventDefault();
      this.closePopover(true);
    }
  }

  protected closePopover(restoreFocus = false): void {
    if (!this.activePanel()) return;
    this.popover().close(restoreFocus);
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

