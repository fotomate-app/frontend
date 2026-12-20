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

  it('tracks open popovers when switching between shortcuts and account', () => {
    const fixture = TestBed.createComponent(NavBar);
    fixture.componentRef.setInput('state', defaultState);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const nav = fixture.componentInstance;
    const shortcuts = host.querySelector('#shortcuts-popover')!;
    const account = host.querySelector('#account-popover')!;
    expect(nav.state().hasOpenPopover).toBe(false);

    // jsdom does not implement the native popover API.
    const query = vi.spyOn(host, 'querySelector');
    query.mockReturnValueOnce(shortcuts);
    shortcuts.dispatchEvent(new Event('toggle'));
    expect(query).toHaveBeenCalledWith(':popover-open');
    expect(nav.state().hasOpenPopover).toBe(true);

    query.mockReturnValueOnce(account);
    shortcuts.dispatchEvent(new Event('toggle'));
    expect(nav.state().hasOpenPopover).toBe(true);

    query.mockReturnValueOnce(null);
    account.dispatchEvent(new Event('toggle'));
    expect(nav.state().hasOpenPopover).toBe(false);
    query.mockRestore();
  });

  it('collapses search on Enter and returns focus to the trigger', async () => {
    const fixture = TestBed.createComponent(NavBar);
    fixture.componentRef.setInput('state', minimalState);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const trigger = host.querySelector<HTMLButtonElement>('.search-trigger')!;
    trigger.click();
    await fixture.whenStable();

    const input = host.querySelector<HTMLInputElement>('search-engine input')!;
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true }));
    expect(input.hidden).toBe(false);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await fixture.whenStable();
    expect(input.hidden).toBe(true);
    expect(document.activeElement).toBe(trigger);
  });

  it('keeps search open only for clicks on the input or clear button', async () => {
    const fixture = TestBed.createComponent(NavBar);
    const host = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('state', minimalState);
    fixture.detectChanges();
    const trigger = host.querySelector<HTMLButtonElement>('.search-trigger')!;
    const input = host.querySelector<HTMLInputElement>('search-engine input')!;
    trigger.click();
    await fixture.whenStable();
    input.click();
    input.value = 'Paris';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(input.hidden).toBe(false);

    host.querySelector('.clear-search svg')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await fixture.whenStable();
    expect(input.value).toBe('');
    expect(input.hidden).toBe(false);

    host.querySelector<HTMLElement>('.expandable')!.click();
    await fixture.whenStable();
    expect(input.hidden).toBe(true);

    trigger.click();
    await fixture.whenStable();
    document.body.click();
    await fixture.whenStable();
    expect(input.hidden).toBe(true);
  });

  it('collapses search when returning past the hero', () => {
    const fixture = TestBed.createComponent(NavBar);
    const nav = fixture.componentInstance;
    const host = fixture.nativeElement as HTMLElement;
    const minimal: NavBarState = {
      ...defaultState,
      type: 'minimal',
      position: 'fixed',
      searchEngineExpanded: false,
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
    host.querySelector<HTMLButtonElement>('search-engine button')!.click();
    expect(document.activeElement).toBe(host.querySelector('search-engine input'));
    fixture.detectChanges();
    expect(host.querySelector('.nav-brand')).toBeNull();
    expect(host.querySelector<HTMLInputElement>('search-engine input')?.hidden).toBe(false);

    nav.state.set(defaultState);
    fixture.detectChanges();
    nav.state.set(minimal);
    fixture.detectChanges();
    expect(host.querySelector('.nav-brand')).toBeTruthy();
    expect(host.querySelector<HTMLInputElement>('search-engine input')?.hidden).toBe(true);
  });
});
