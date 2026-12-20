import { DOCUMENT } from '@angular/common';
import { Component, computed, ElementRef, inject, model, type WritableSignal } from '@angular/core';
import { SearchEngine } from '../search-engine/search-engine';
import { ToggleButton } from '../toggle-button/toggle-button';
import { ThemeService } from '../../../services/theme-service';
import { ROUTER_OUTLET_DATA, Router, RouterLink } from '@angular/router';
import { Icon } from '../icon/icon';

@Component({
  imports: [Icon, SearchEngine, ToggleButton, RouterLink],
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
    '(document:scroll)': 'closeOpenPopovers()',
  },
  styleUrl: './nav-bar.css',
  templateUrl: './nav-bar.html',
})
export class NavBar {
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly themeService = inject(ThemeService);

  state = model.required<NavBarState>();

  protected readonly activeRouteName = computed<string>(() => {
    if (!this.router.lastSuccessfulNavigation()) return '';
    return this.router.routerState.snapshot.root.firstChild?.data['label'] ?? '';
  });

  activeTheme = this.themeService.active;
  toggleTheme = this.themeService.toggleTheme;

  protected readonly backgroundColor = computed(() => {
    const state = this.state();
    return state.appearance === 'solid' ? state.backgroundColor : undefined;
  });

  protected readonly expanded = computed(() => {
    const state = this.state();
    return state.type === 'minimal' && state.searchEngineExpanded;
  });

  protected syncPopoverState(): void {
    const hasOpenPopover = !!this.host.nativeElement.querySelector(':popover-open');
    this.state.update((state) =>
      state.hasOpenPopover === hasOpenPopover ? state : { ...state, hasOpenPopover },
    );
  }

  protected closeOpenPopovers(): void {
    if (!this.state().hasOpenPopover) return;
    this.document
      .querySelectorAll<HTMLElement>(':popover-open')
      .forEach((popover) => popover.hidePopover());
  }

  expandSearchEngine(): void {
    this.state.update((state) =>
      state.type === 'minimal' ? { ...state, searchEngineExpanded: true, hasOpenPopover: false } : state,
    );
  }

  collapseSearchEngine(): void {
    this.state.update((state) =>
      state.type === 'minimal' ? { ...state, searchEngineExpanded: false } : state,
    );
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
  overrides: NavBarOverrides & { expanded?: boolean } = {},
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
  position: 'absolute'
} satisfies NavBarBaseState

export const defaultState = {
  ...baseState,
  type: 'default',
  appearance: 'transparent',
} satisfies NavBarState;

export const minimalState = {
  ...baseState,
  type: 'minimal',
  appearance: 'transparent',
  searchEngineExpanded: false,
} satisfies NavBarState;

export type NavBarState = NavBarBaseState & NavBarType & NavBarAppearance;

type NavBarOverrides = Partial<Pick<NavBarBaseState, 'position' | 'isHidden'>> &
  (NavBarAppearance | { appearance?: never });

interface NavBarBaseState {
  position: NavBarPosition;
  isHidden: boolean;
  hasOpenPopover: boolean;
  isHovered: boolean;
}

type NavBarPosition = 'fixed' | 'absolute' | 'sticky';

type NavBarType = { type: 'default' } | { type: 'minimal'; searchEngineExpanded: boolean };

type NavBarAppearance =
  | { appearance: 'glass' }
  | { appearance: 'transparent' }
  | { appearance: 'solid'; backgroundColor: string };

