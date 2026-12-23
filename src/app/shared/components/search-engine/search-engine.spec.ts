import { TestBed } from '@angular/core/testing';
import { onTestFinished, vi } from 'vitest';
import { SearchEngine } from './search-engine';

afterEach(() => vi.unstubAllGlobals());

function setup() {
  const media = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('matchMedia', vi.fn(() => media));
  const viewport = Object.assign(new EventTarget(), { height: 800, offsetTop: 0 });
  vi.stubGlobal('visualViewport', viewport);
  vi.stubGlobal('scrollTo', vi.fn());
  const fixture = TestBed.createComponent(SearchEngine);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const dialog = host.querySelector('dialog')!;
  // jsdom does not implement the native dialog methods.
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => {
    dialog.open = false;
    dialog.dispatchEvent(new Event('close'));
  };
  const field = dialog.querySelector('input')!;
  const input = host.querySelector('input')!;
  const open = () => {
    input.click();
    fixture.detectChanges();
  };
  const resize = (matches: boolean) => {
    media.matches = matches;
    media.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  };
  return { fixture, resize, host, dialog, field, viewport, open };
}

it('opens a modal with focus on the field and keeps it open on blur', () => {
  const { open, dialog, field } = setup();
  open();
  expect(dialog.open).toBe(true);
  expect(document.activeElement).toBe(field);
  field.blur();
  expect(dialog.open).toBe(true);
  expect(window.scrollTo).not.toHaveBeenCalled();
});

it('places the caret after the saved query when reopening the dialog', () => {
  const { fixture, open, dialog, field } = setup();
  open();
  field.value = 'p';
  field.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  dialog.querySelector<HTMLButtonElement>('[aria-label="Close search"]')!.click();
  field.blur();
  field.setSelectionRange(0, 0);

  open();
  expect(field.value).toBe('p');
  expect(field.selectionStart).toBe(1);
  expect(field.selectionEnd).toBe(1);
});

it('shares the query and allows clearing it without closing the dialog', () => {
  const { fixture, host, open, dialog, field } = setup();
  open();
  field.value = 'Paris';
  field.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  expect(host.querySelector('input')!.value).toBe('Paris');
  field.value = '';
  field.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  expect(fixture.componentInstance.query()).toBe('');
  expect(document.activeElement).toBe(field);
  expect(dialog.open).toBe(true);
});

it('tracks the visual viewport while open and resets only the dialog scroll on close', async () => {
  const { viewport, open, dialog } = setup();
  open();
  viewport.height = 380;
  viewport.dispatchEvent(new Event('resize'));
  expect(dialog.style.getPropertyValue('--visual-viewport-height')).toBe('380px');
  viewport.offsetTop = 12;
  viewport.dispatchEvent(new Event('scroll'));
  expect(dialog.style.top).toBe('12px');
  dialog.scrollTop = 120;
  const closed = new Promise<void>(resolve => dialog.addEventListener('close', () => resolve()));
  dialog.querySelector<HTMLButtonElement>('header > button')!.click();
  await closed;
  expect(dialog.open).toBe(false);
  expect(window.scrollTo).not.toHaveBeenCalled();
  expect(dialog.scrollTop).toBe(0);
  viewport.dispatchEvent(new Event('resize'));
  expect(dialog.style.getPropertyValue('--visual-viewport-height')).toBe('');
  expect(dialog.style.top).toBe('');
});

it('renders the search field without a dialog on an initially wide viewport', async () => {
  const media = Object.assign(new EventTarget(), { matches: true });
  vi.stubGlobal('matchMedia', () => media);
  const fixture = TestBed.createComponent(SearchEngine);
  await fixture.whenStable();
  const host = fixture.nativeElement as HTMLElement;
  expect(host.querySelector('input')).toBeTruthy();
  expect(host.querySelector('dialog, .launcher, .panel')).toBeNull();
});

it('switches at 50rem and preserves the query and history across variants', () => {
  const { host, fixture, resize, open, dialog } = setup();
  expect(window.matchMedia).toHaveBeenCalledWith('(width >= 50rem)');
  expect(host.querySelector('.panel')).toBeNull();
  const original = host.querySelector('input')!;
  expect(original.readOnly).toBe(true);
  original.focus();
  open();
  expect(host.querySelector('.panel')).toBeNull();
  dialog.querySelector<HTMLButtonElement>('ol button')!.click();
  fixture.detectChanges();
  resize(true);
  expect(host.querySelector('dialog')).toBeNull();
  const input = host.querySelector('input')!;
  expect(input).toBe(original);
  expect(input.readOnly).toBe(false);
  input.click();
  fixture.detectChanges();
  expect(host.querySelector('ol')!.textContent).not.toContain('polaroid');
  input.value = 'food';
  input.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  expect(host.querySelector('ol')!.textContent.trim()).toBe('food');
  resize(false);
  expect(host.querySelector('input')!.value).toBe('food');
  expect(host.querySelector('.panel')).toBeNull();
});

it('transfers focus and the query across repeated breakpoint changes', async () => {
  const { fixture, host, resize } = setup();
  resize(true);
  const input = host.querySelector('input')!;
  input.focus();
  const prototype = HTMLDialogElement.prototype;
  const original = prototype.showModal;
  prototype.showModal = function () { this.open = true; };
  onTestFinished(() => {
    if (original) prototype.showModal = original;
    else Reflect.deleteProperty(prototype, 'showModal');
  });
  input.value = 'Paris';
  input.dispatchEvent(new Event('input'));
  resize(false);
  await fixture.whenStable();
  const dialog = host.querySelector('dialog')!;
  expect(dialog.open).toBe(true);
  expect(document.activeElement).toBe(dialog.querySelector('input'));
  const mobile = dialog.querySelector('input')!;
  expect(mobile.value).toBe('Paris');
  mobile.value = 'food';
  mobile.dispatchEvent(new Event('input'));
  resize(true);
  await fixture.whenStable();
  expect(host.querySelector('dialog')).toBeNull();
  expect(document.activeElement).toBe(input);
  expect(input.value).toBe('food');
  expect(host.querySelector('.panel')).toBeTruthy();

  resize(false);
  await fixture.whenStable();
  expect(document.activeElement).toBe(host.querySelector('dialog[open] input'));
});

it('keeps the dialog closed when resizing without focus in the field', () => {
  const { host, resize } = setup();
  resize(true);
  expect(document.activeElement).not.toBe(host.querySelector('input'));
  resize(false);
  expect(host.querySelector('dialog')!.open).toBe(false);
});

it('dismisses the results panel on Escape or when focus leaves search', () => {
  const { host, fixture, resize } = setup();
  resize(true);
  const input = host.querySelector('input')!;
  input.focus();
  fixture.detectChanges();
  expect(host.querySelector('.panel')).toBeTruthy();
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  fixture.detectChanges();
  expect(host.querySelector('.panel')).toBeNull();
  input.click();
  fixture.detectChanges();
  const remove = host.querySelector<HTMLButtonElement>('ol button')!;
  remove.focus();
  fixture.detectChanges();
  expect(host.querySelector('.panel')).toBeTruthy();
  remove.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  fixture.detectChanges();
  expect(document.activeElement).toBe(input);
  expect(host.querySelector('.panel')).toBeNull();
  input.click();
  fixture.detectChanges();
  input.blur();
  fixture.detectChanges();
  expect(host.querySelector('.panel')).toBeNull();
});

it('contains single-finger swipes at both boundaries while allowing long results and zoom', () => {
  const { open, dialog } = setup();
  open();
  const touch = (type: string, ...positions: number[]) => {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'touches', { value: positions.map(clientY => ({ clientY })) });
    dialog.querySelector('.results')!.dispatchEvent(event);
    return event.defaultPrevented;
  };
  touch('touchstart', 100);
  expect(touch('touchmove', 80)).toBe(true);
  expect(touch('touchmove', 90)).toBe(true);
  expect(touch('touchmove', 80, 120)).toBe(false);
  Object.defineProperties(dialog, { clientHeight: { value: 300 }, scrollHeight: { value: 800 } });
  expect(touch('touchmove', 100)).toBe(true);
  expect(touch('touchmove', 80)).toBe(false);
  dialog.scrollTop = 500;
  expect(touch('touchmove', 60)).toBe(true);
  expect(touch('touchmove', 80)).toBe(false);
  dialog.close();
  expect(touch('touchmove', 60)).toBe(false);
});

it('keeps the final result in the list when the keyboard reduces the viewport', () => {
  const { open, dialog, viewport } = setup();
  open();
  const lastResult = dialog.querySelectorAll('.results li')[4].textContent;
  viewport.height = 420;
  viewport.dispatchEvent(new Event('resize'));
  expect(dialog.style.getPropertyValue('--visual-viewport-height')).toBe('420px');
  expect(dialog.querySelector('.results li:last-child')?.textContent).toBe(lastResult);
});
