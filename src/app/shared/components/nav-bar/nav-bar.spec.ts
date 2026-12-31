import { gsap } from 'gsap';
import { vi } from 'vitest';
import { provideRouter, Router } from '@angular/router';
import { routes } from '../../../app.routes';
import { TestBed } from '@angular/core/testing';
import { defaultState, minimalState, NavBar, NavBarState } from './nav-bar';

describe('NavBar', () => {
  beforeEach(() => {
    const labelRoutes = routes
      .flatMap(route => route.children ?? [])
      .filter(route => route.data)
      .map(({ path, pathMatch, data }) => ({ path, pathMatch, data, children: [] }));
    TestBed.configureTestingModule({ providers: [provideRouter(labelRoutes)] });
  });

  it('opens both panels from the right below 45rem and removes the sheet on desktop', async () => {
    await TestBed.inject(Router).navigateByUrl('/explore');
    const media = Object.assign(new EventTarget(), { matches: true });
    const matchMedia = vi.fn(() => media);
    vi.stubGlobal('matchMedia', matchMedia);
    try {
      const fixture = TestBed.createComponent(NavBar);
      fixture.componentRef.setInput('state', defaultState);
      fixture.detectChanges();
      fixture.detectChanges();
      expect(matchMedia).toHaveBeenCalledWith('(width < 45rem)');
      const host = fixture.nativeElement as HTMLElement;
      expect(host.querySelector('#nav-popover')).toBeNull();
      const menu = host.querySelector<HTMLButtonElement>('[aria-haspopup="dialog"]')!;
      const sheet = host.querySelector('draggable-sheet')!;
      expect(sheet.getAttribute('data-side')).toBe('right');
      const dialog = sheet.querySelector('dialog')!;
      Object.assign(sheet.querySelector('.sheet-backdrop')!, {
        showPopover: vi.fn(), hidePopover: vi.fn(), getAnimations: () => [], matches: () => false,
      });
      dialog.getAnimations = () => [];
      dialog.showModal = () => { dialog.open = true; };
      dialog.close = () => {
        dialog.open = false;
        dialog.dispatchEvent(new Event('close'));
      };
      menu.click();
      expect(dialog.open).toBe(true);
      expect(dialog.querySelector('.sheet-main')?.textContent).toContain('Explore');
      expect(dialog.querySelector('.sheet-footer a[href="/auth"]')?.textContent).toBe('Sign in');
      const settings = dialog.querySelector<HTMLDetailsElement>('details.settings')!;
      const summary = settings.querySelector('summary')!;
      expect(settings.open).toBe(false);
      const main = dialog.querySelector<HTMLElement>('.sheet-main')!;
      Object.defineProperties(main, {
        scrollHeight: { value: 500 },
        clientHeight: { value: 350 },
      });
      summary.click();
      expect(main.scrollTop).toBe(150);

      const items = settings.querySelectorAll<HTMLElement>(':scope > div > ul > li');
      summary.click();
      media.matches = false;
      main.scrollTop = 0;
      summary.click();
      const timeline = gsap.getTweensOf(main)[0].parent as gsap.core.Timeline;
      expect(timeline.duration()).toBeCloseTo(0.3);
      const angle = () => parseFloat(settings.style.getPropertyValue('--accordion-chevron-angle'));
      timeline.pause(0.12);
      expect(angle()).toBeGreaterThan(45);
      expect(angle()).toBeLessThan(225);
      expect(main.scrollTop).toBe(150);
      expect(Number(items[0].style.opacity)).toBeGreaterThan(Number(items[1].style.opacity));
      expect(items[2].style.opacity).toBe('0');
      summary.click();
      const list = settings.querySelector(':scope > div') as HTMLElement;
      const closing = gsap.getTweensOf(list)[0].parent as gsap.core.Timeline;
      expect(closing.duration()).toBeCloseTo(0.3);
      const startAngle = angle();
      closing.pause(0.09);
      expect(angle()).toBeLessThan(startAngle);
      expect(settings.open).toBe(true);
      expect(list.inert).toBe(true);
      expect(Number(gsap.getProperty(items[2], 'y'))).toBeLessThan(0);
      closing.progress(1);
      expect(angle()).toBe(45);
      expect(settings.open).toBe(false);
      expect(items[1].style.opacity).toBe('');
      summary.click();
      summary.click();
      expect(list.inert).toBe(true);
      summary.click();
      expect(gsap.getTweensOf(main)).toHaveLength(1);
      const sections = settings.querySelectorAll('details');
      for (const section of sections) {
        const submenu = section.querySelector('ul')!;
        section.querySelector('summary')!.click();
        const reveal = gsap.getTweensOf(section)[0].parent as gsap.core.Timeline;
        expect(reveal.duration()).toBeCloseTo(submenu.children.length * 0.1);
        reveal.progress(1);
        expect(section.style.getPropertyValue('--accordion-chevron-angle')).toBe('225deg');
        section.querySelector('summary')!.click();
        const panel = submenu.parentElement!;
        expect(panel.inert).toBe(true);
        const hide = gsap.getTweensOf(panel)[0].parent as gsap.core.Timeline;
        expect(hide.duration()).toBeCloseTo(submenu.children.length * 0.1);
        hide.progress(1);
        expect(section.style.getPropertyValue('--accordion-chevron-angle')).toBe('45deg');
        expect(section.open).toBe(false);
      }
      const [appearance, language] = sections;
      appearance.querySelector('summary')!.click();
      language.querySelector('summary')!.click();
      expect(appearance.querySelector('div')!.inert).toBe(true);
      expect(language.open).toBe(true);
      gsap.getTweensOf(appearance)[0].parent!.progress(1);
      expect(appearance.open).toBe(false);
      media.matches = true;
      language.querySelector('summary')!.click();
      expect(settings.open).toBe(true);
      expect(Array.from(settings.querySelectorAll('li > details > summary'), item => item.textContent.trim()))
        .toEqual(['Appearance', 'Language', 'Accessibility']);
      const options = [
        ['Dark', 'Light'],
        ['English', 'French', 'Spanish', 'German'],
        ['Reduce motion', 'High contrast'],
      ];
      settings.querySelectorAll('details').forEach((section, index) => {
        expect(section.open).toBe(false);
        section.querySelector('summary')!.click();
        expect(section.open).toBe(true);
        expect(settings.querySelectorAll('details[open]')).toHaveLength(1);
        expect(Array.from(section.querySelectorAll('li'), item => item.textContent.trim()))
          .toEqual(options[index]);
      });
      summary.click();
      expect(settings.open).toBe(false);
      expect(settings.querySelector('details[open]')).toBeNull();
      summary.click();
      language.querySelector('summary')!.click();
      expect(language.open).toBe(true);
      dialog.querySelector<HTMLButtonElement>('[aria-label="Close menu"]')!.click();
      await fixture.whenStable();
      expect(dialog.open).toBe(false);

      menu.click();
      expect(dialog.open).toBe(true);
      expect(settings.open).toBe(false);
      expect(settings.querySelector('details[open]')).toBeNull();
      dialog.querySelector<HTMLAnchorElement>('a[href="/explore"]')!.click();
      await fixture.whenStable();
      expect(dialog.open).toBe(false);
      media.matches = false;
      media.dispatchEvent(new Event('change'));
      fixture.detectChanges();
      expect(host.querySelector('draggable-sheet')).toBeNull();
      expect(host.querySelector('.menu-trigger')).toBe(menu);
      expect(host.querySelectorAll('[popovertarget]')).toHaveLength(2);
    } finally {
      vi.unstubAllGlobals();
    }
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
    expect(host.querySelector('.route')?.textContent).toBe('Home');

    await router.navigateByUrl('/explore');
    fixture.detectChanges();
    expect(host.querySelector('.route')?.textContent).toBe('Explore');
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

  it('blocks wheel scrolling outside the menu limits while preserving scrolling and zoom', () => {
    const fixture = TestBed.createComponent(NavBar);
    fixture.componentRef.setInput('state', defaultState);
    fixture.detectChanges();
    const panel = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('#nav-popover')!;
    const wheel = (deltaY: number, ctrlKey = false) => {
      const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY, ctrlKey });
      panel.querySelector('.shortcuts-view')!.dispatchEvent(event);
      return event.defaultPrevented;
    };

    expect(panel.hasAttribute('data-lenis-prevent')).toBe(true);
    Object.defineProperty(panel, 'clientHeight', { value: 200 });
    Object.defineProperty(panel, 'scrollHeight', { configurable: true, value: 200 });
    expect(wheel(20)).toBe(true);
    expect(wheel(-20)).toBe(true);
    expect(wheel(-20, true)).toBe(false);

    Object.defineProperty(panel, 'scrollHeight', { value: 400 });
    expect(wheel(-20)).toBe(true);
    expect(wheel(20)).toBe(false);
    panel.scrollTop = 200;
    expect(wheel(20)).toBe(true);
    expect(wheel(-20)).toBe(false);
  });

  it('keeps the glass visible while switching and returns focus to the latest trigger', () => {
    const fixture = TestBed.createComponent(NavBar);
    fixture.componentRef.setInput('state', defaultState);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const [shortcuts, account] = host.querySelectorAll<HTMLButtonElement>('[popovertarget]');
    const panel = host.querySelector<HTMLElement>('#nav-popover')!;
    const [quickMenu, accountMenu] = panel.querySelectorAll<HTMLElement>('.view-content');
    const visibleMenu = () => panel.querySelector('.view-content:not([hidden])');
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
      expect(accountMenu.querySelector('#account-title')?.textContent).toBe('Account');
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
      expect(quickMenu.querySelector('#shortcuts-title')?.textContent).toBe('Quick Menu');
      expect(fadeContent).not.toHaveBeenCalled();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(document.activeElement).toBe(shortcuts);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('switches panels and closes on scroll or current route selection with reduced motion', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/explore');
    const navigation = router.lastSuccessfulNavigation();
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
      expect(host.querySelector('.view-content:not([hidden]) .title')?.textContent).toBe('Account');
      expect(shortcuts.getAttribute('aria-expanded')).toBe('false');
      expect(account.getAttribute('aria-expanded')).toBe('true');
      document.dispatchEvent(new Event('scroll'));
      expect(open.size).toBe(0);
      expect(fixture.componentInstance.state().hasOpenPopover).toBe(false);
      shortcuts.click();
      fixture.detectChanges();
      expect(open.size).toBe(1);
      host.querySelector<HTMLAnchorElement>('a[href="/explore"]')!.click();
      await fixture.whenStable();
      expect(open.size).toBe(0);
      expect(router.lastSuccessfulNavigation()).toBe(navigation);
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
