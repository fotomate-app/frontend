import { vi } from 'vitest';
import { provideRouter, Router } from '@angular/router';
import { routes } from '../../../app.routes';
import { TestBed } from '@angular/core/testing';
import { defaultState, minimalState, NavBar, NavBarState } from './nav-bar';

describe('NavBar', () => {
  beforeEach(() => {
    const labelRoutes = routes
      .filter(route => route.data)
      .map(({ path, pathMatch, data }) => ({ path, pathMatch, data, children: [] }));
    TestBed.configureTestingModule({ providers: [provideRouter(labelRoutes)] });
  });

  it('applies and clears the background color supplied through state', () => {
    const fixture = TestBed.createComponent(NavBar);
    const host = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('state', {
      ...defaultState,
      appearance: 'solid',
      backgroundColor: 'navy',
    });
    fixture.detectChanges();
    expect(host.dataset['navAppearance']).toBe('solid');
    expect(host.style.backgroundColor).toBe('navy');

    fixture.componentRef.setInput('state', defaultState);
    fixture.detectChanges();
    expect(host.dataset['navAppearance']).toBe('transparent');
    expect(host.style.backgroundColor).toBe('');
  });

  it('updates the label when navigating between pages', async () => {
    const fixture = TestBed.createComponent(NavBar);
    fixture.componentRef.setInput('state', defaultState);
    const router = TestBed.inject(Router);
    const host = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();

    await router.navigateByUrl('/');
    fixture.detectChanges();
    expect(host.querySelector('.active-route-label')?.textContent).toBe('Home');

    await router.navigateByUrl('/explore');
    fixture.detectChanges();
    expect(host.querySelector('.active-route-label')?.textContent).toBe('Explore');
  });

  it('keeps the panel open through the fade and cancels stale dismissals', () => {
    const fixture = TestBed.createComponent(NavBar);
    fixture.componentRef.setInput('state', defaultState);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const trigger = host.querySelector<HTMLButtonElement>('[aria-label="Shortcuts"]')!;
    const panel = host.querySelector<HTMLElement>('#nav-popover')!;
    const animations: { cancel: () => void; onfinish?: () => void }[] = [];
    let open = false;
    Object.assign(panel, {
      matches: () => open,
      showPopover: () => open = true,
      hidePopover: () => open = false,
      animate: () => {
        const animation = { cancel: vi.fn() };
        animations.push(animation);
        return animation;
      },
    });
    panel.style.opacity = '0.5';
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    try {
      trigger.click();
      panel.click();
      expect(fixture.componentInstance.state().hasOpenPopover).toBe(true);
      document.body.click();
      expect(open).toBe(true);
      const exit = animations.at(-1)!;
      trigger.click();
      expect(exit.cancel).toHaveBeenCalled();
      exit.onfinish?.();
      expect(open).toBe(true);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(document.activeElement).toBe(trigger);
      expect(fixture.componentInstance.state().hasOpenPopover).toBe(false);
      animations.at(-1)!.onfinish?.();
      expect(open).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('keeps the glass visible while switching and returns focus to the latest trigger', () => {
    const fixture = TestBed.createComponent(NavBar);
    fixture.componentRef.setInput('state', defaultState);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const [shortcuts, account] = host.querySelectorAll<HTMLButtonElement>('[popovertarget]');
    const panel = host.querySelector<HTMLElement>('#nav-popover')!;
    const [quickMenu, accountMenu] = panel.querySelectorAll<HTMLElement>('.panel-content');
    const visibleMenu = () => panel.querySelector('.panel-content:not([hidden])');
    const showPopover = vi.fn();
    const hidePopover = vi.fn();
    const animate = vi.fn(() => ({ cancel: vi.fn() }));
    const fadeContent = vi.fn();
    Object.assign(panel, { showPopover, hidePopover, animate, matches: () => false });
    for (const menu of [quickMenu, accountMenu]) Object.assign(menu, { animate: fadeContent });
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    try {
      shortcuts.click();
      fixture.detectChanges();
      expect(visibleMenu()).toBe(quickMenu);
      expect(accountMenu.hidden).toBe(true);
      account.click();
      fixture.detectChanges();
      expect(visibleMenu()).toBe(accountMenu);
      expect(quickMenu.hidden).toBe(true);
      expect(panel.getAttribute('aria-labelledby')).toBe('account-title');
      expect(showPopover).toHaveBeenCalledTimes(1);
      expect(hidePopover).not.toHaveBeenCalled();
      expect(animate).toHaveBeenCalledTimes(2);
      expect(animate).toHaveBeenLastCalledWith(
        [expect.objectContaining({ height: expect.any(String) }), expect.anything()],
        expect.objectContaining({ duration: 180 }),
      );
      shortcuts.click();
      fixture.detectChanges();
      expect(visibleMenu()).toBe(quickMenu);
      expect(accountMenu.hidden).toBe(true);
      expect(panel.getAttribute('aria-labelledby')).toBe('shortcuts-title');
      expect(fadeContent).not.toHaveBeenCalled();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(document.activeElement).toBe(shortcuts);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('switches panels and closes on scroll immediately with reduced motion', () => {
    const fixture = TestBed.createComponent(NavBar);
    fixture.componentRef.setInput('state', defaultState);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const [shortcuts, account] = Array.from(host.querySelectorAll<HTMLButtonElement>('[popovertarget]'));
    const open = new Set<HTMLElement>();
    for (const panel of host.querySelectorAll<HTMLElement>('.popover')) {
      Object.assign(panel, {
        matches: () => open.has(panel),
        showPopover: () => open.add(panel),
        hidePopover: () => open.delete(panel),
      });
    }
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    try {
      shortcuts.click();
      expect(open.size).toBe(1);
      account.click();
      fixture.detectChanges();
      expect([...open]).toEqual([host.querySelector('#nav-popover')]);
      expect(host.querySelector('.panel-content:not([hidden]) .title')?.textContent).toBe('Account');
      expect(shortcuts.getAttribute('aria-expanded')).toBe('false');
      expect(account.getAttribute('aria-expanded')).toBe('true');
      document.dispatchEvent(new Event('scroll'));
      expect(open.size).toBe(0);
      expect(fixture.componentInstance.state().hasOpenPopover).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('updates visibility and keeps the brand in the minimal navbar', () => {
    const fixture = TestBed.createComponent(NavBar);
    const nav = fixture.componentInstance;
    const host = fixture.nativeElement as HTMLElement;
    const minimal: NavBarState = {
      ...minimalState,
      position: 'fixed',
    };

    nav.state.set(minimal);
    fixture.detectChanges();
    expect(host.dataset['navType']).toBe('minimal');
    expect(host.dataset['navPosition']).toBe('fixed');
    expect(host.hasAttribute('data-nav-hidden')).toBe(false);
    nav.state.set({ ...minimal, isHidden: true });
    fixture.detectChanges();
    expect(host.hasAttribute('data-nav-hidden')).toBe(true);
    nav.state.set(minimal);
    fixture.detectChanges();
    expect(host.hasAttribute('data-nav-hidden')).toBe(false);
    expect(host.querySelector('.nav-brand')).toBeTruthy();
    expect(host.querySelector('search-engine')).toBeNull();
  });
});
