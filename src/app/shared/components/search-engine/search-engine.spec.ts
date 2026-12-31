import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { onTestFinished, vi } from 'vitest';
import { SearchEngine } from './search-engine';

afterEach(() => vi.unstubAllGlobals());

function setup() {
  const media = Object.assign(new EventTarget(), { matches: true });
  const bottomSheetQuery = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('matchMedia', vi.fn((query: string) => query === '(width < 30rem)' ? bottomSheetQuery : media));
  const viewport = Object.assign(new EventTarget(), { height: 800, offsetTop: 0 });
  vi.stubGlobal('visualViewport', viewport);
  vi.stubGlobal('scrollTo', vi.fn());
  const fixture = TestBed.createComponent(SearchEngine);
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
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
  const resize = (wide: boolean) => {
    media.matches = !wide;
    media.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  };
  return { navigate, fixture, resize, bottomSheetQuery, host, dialog, field, viewport, open };
}

it('shows image search when the empty dialog returns focus to the read-only trigger', () => {
  const { fixture, host, open, dialog } = setup();
  const trigger = host.querySelector('input')!;
  trigger.focus();
  open();
  dialog.close();
  trigger.focus();
  fixture.detectChanges();
  expect(document.activeElement).toBe(trigger);
  expect(host.querySelector('[aria-label="Search by image"]')).not.toBeNull();
});

it('keeps image search reachable from the empty field and closes suggestions on button focus', () => {
  const { fixture, host, resize } = setup();
  resize(true);
  const input = host.querySelector('input')!;
  input.focus();
  fixture.detectChanges();
  expect(host.querySelector('[role="grid"]')).not.toBeNull();
  const button = host.querySelector<HTMLButtonElement>('button[aria-label="Search by image"]')!;
  button.focus();
  fixture.detectChanges();
  expect(document.activeElement).toBe(button);
  expect(host.querySelector('[role="grid"]')).toBeNull();
  input.focus();
  fixture.detectChanges();
  expect(host.querySelector('[role="grid"]')).not.toBeNull();
  fixture.componentInstance.query.set('Paris');
  fixture.detectChanges();
  expect(button.isConnected).toBe(false);
  expect(host.querySelector('button.submit')).not.toBeNull();
});

it.each(['Enter', ' '])('opens the read-only search dialog with key "%s"', (key) => {
  const { host, dialog } = setup();
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  host.querySelector('input')!.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
  expect(dialog.open).toBe(true);
});

it('reopens suggestions after Escape without preventing space input', () => {
  const { host, fixture, resize } = setup();
  resize(true);
  const input = host.querySelector('input')!;
  input.focus();
  fixture.detectChanges();
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  fixture.detectChanges();
  expect(host.querySelector('.anchored')).toBeNull();

  const event = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
  input.dispatchEvent(event);
  fixture.detectChanges();
  expect(event.defaultPrevented).toBe(false);
  expect(host.querySelector('.anchored')).not.toBeNull();
});

it('opens a modal with focus on the field and keeps it open on blur', () => {
  const { open, dialog, field } = setup();
  open();
  expect(dialog.open).toBe(true);
  expect(document.activeElement).toBe(field);
  field.blur();
  expect(dialog.open).toBe(true);
  expect(window.scrollTo).not.toHaveBeenCalled();
});

it.each(['', 'Paris'])('focuses the dialog synchronously on each click with the caret after "%s"', (query) => {
  const { fixture, dialog, host } = setup();
  const trigger = host.querySelector('input')!;
  trigger.focus();
  const field = dialog.querySelector('input')!;
  // Check before Angular runs another render or any asynchronous callback.
  trigger.click();
  expect(document.activeElement).toBe(field);
  expect(field.selectionStart).toBe(0);
  field.value = query;
  field.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  field.setSelectionRange(0, 0);
  dialog.querySelector<HTMLButtonElement>('[aria-label="Close search"]')!.click();
  trigger.focus();
  fixture.detectChanges();

  trigger.click();
  expect(dialog.open).toBe(true);
  expect(document.activeElement).toBe(field);
  expect(field.value).toBe(query);
  expect(field.selectionStart).toBe(query.length);
  expect(field.selectionEnd).toBe(query.length);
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
  const media = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('matchMedia', () => media);
  const fixture = TestBed.createComponent(SearchEngine);
  await fixture.whenStable();
  const host = fixture.nativeElement as HTMLElement;
  expect(host.querySelector('input')).toBeTruthy();
  expect(host.querySelector('dialog, .launcher, .anchored')).toBeNull();
});

it('switches at 45rem and preserves the query and history across variants', () => {
  const { host, fixture, resize, open, dialog } = setup();
  expect(window.matchMedia).toHaveBeenCalledWith('(width < 45rem)');
  expect(host.querySelector('.anchored')).toBeNull();
  const original = host.querySelector('input')!;
  expect(original.readOnly).toBe(true);
  original.focus();
  open();
  expect(host.querySelector('.anchored')).toBeNull();
  dialog.querySelector<HTMLButtonElement>('[role="grid"] button[aria-label^="Remove "]')!.click();
  fixture.detectChanges();
  resize(true);
  expect(host.querySelector('dialog')).toBeNull();
  const input = host.querySelector('input')!;
  expect(input).toBe(original);
  expect(input.readOnly).toBe(false);
  input.click();
  fixture.detectChanges();
  expect(host.querySelector('[role="grid"]')!.textContent).not.toContain('polaroid');
  input.value = 'food';
  input.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  expect(host.querySelector('[role="grid"]')!.textContent.trim()).toBe('food');
  resize(false);
  expect(host.querySelector('input')!.value).toBe('food');
  expect(host.querySelector('.anchored')).toBeNull();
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
  expect(host.querySelector('.anchored')).toBeTruthy();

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
  expect(host.querySelector('.anchored')).toBeTruthy();
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  fixture.detectChanges();
  expect(host.querySelector('.anchored')).toBeNull();
  input.click();
  fixture.detectChanges();
  const remove = host.querySelector<HTMLButtonElement>('[role="grid"] button[aria-label^="Remove "]')!;
  remove.focus();
  fixture.detectChanges();
  expect(host.querySelector('.anchored')).toBeTruthy();
  remove.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  fixture.detectChanges();
  expect(document.activeElement).toBe(input);
  expect(host.querySelector('.anchored')).toBeNull();
  input.click();
  fixture.detectChanges();
  input.blur();
  fixture.detectChanges();
  expect(host.querySelector('.anchored')).toBeNull();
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
  const lastResult = dialog.querySelectorAll('.results [role="row"]')[4].textContent;
  viewport.height = 420;
  viewport.dispatchEvent(new Event('resize'));
  expect(dialog.style.getPropertyValue('--visual-viewport-height')).toBe('420px');
  expect(dialog.querySelector('.results [role="row"]:last-child')?.textContent).toBe(lastResult);
});

it.each([false, true])('repairs a reset caret unless the user interacted (interaction: %s)', (interacted) => {
  const { fixture, open, dialog, field } = setup();
  open();
  field.value = 'blabla';
  field.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  dialog.close();
  open();
  expect(field.selectionStart).toBe(6);
  document.dispatchEvent(new Event('selectionchange'));
  if (interacted) field.dispatchEvent(new Event('pointerdown'));
  field.setSelectionRange(0, 0);
  document.dispatchEvent(new Event('selectionchange'));
  expect(field.selectionStart).toBe(interacted ? 0 : 6);
  expect(field.selectionEnd).toBe(interacted ? 0 : 6);

  field.setSelectionRange(0, 0);
  document.dispatchEvent(new Event('selectionchange'));
  expect(field.selectionStart).toBe(0);
});

it('leaves the caret alone after the opening window', () => {
  const { fixture, open, field } = setup();
  fixture.componentInstance.query.set('ft');
  fixture.detectChanges();
  vi.useFakeTimers();
  try {
    open();
    vi.advanceTimersByTime(501);
    field.setSelectionRange(0, 0);
    field.dispatchEvent(new Event('selectionchange'));
    expect(field.selectionStart).toBe(0);
  } finally {
    vi.useRealTimers();
  }
});

it.each([false, true])('reapplies the empty caret after paint unless typing started (typing: %s)', (typing) => {
  const { open, dialog, field } = setup();
  open();
  dialog.close();
  field.blur();
  vi.useFakeTimers();
  try {
    open();
    const selection = vi.spyOn(field, 'setSelectionRange');
    vi.advanceTimersToNextFrame();
    expect(selection).not.toHaveBeenCalled();
    if (typing) field.dispatchEvent(new Event('beforeinput'));
    vi.advanceTimersToNextFrame();
    expect(selection).toHaveBeenCalledTimes(typing ? 0 : 1);
    if (!typing) expect(selection).toHaveBeenCalledWith(0, 0);
    expect(field.value).toBe('');
    expect(document.activeElement).toBe(field);
  } finally {
    vi.useRealTimers();
  }
});

it.each([false, true])('toggles visual search over the field (wide: %s)', (wide) => {
  const { host, fixture, resize } = setup();
  resize(wide);
  const trigger = host.querySelector<HTMLButtonElement>('button[aria-label="Search by image"]')!;
  trigger.click();
  fixture.detectChanges();
  expect(document.activeElement).toBe(trigger);
  expect(host.querySelector('.anchored.visual header h1')?.textContent).toBe('Search by image');
  expect(host.querySelector('.anchored.visual > file-dropzone')).not.toBeNull();
  expect(trigger.getAttribute('aria-expanded')).toBe('true');
  expect(trigger.getAttribute('aria-label')).toBe('Close image search');
  trigger.click();
  fixture.detectChanges();
  expect(host.querySelector('.anchored')).toBeNull();
  expect(trigger.getAttribute('aria-expanded')).toBe('false');
});

it('keeps visual search open until the second click when Safari blurs the trigger', () => {
  const { host, fixture } = setup();
  const trigger = host.querySelector<HTMLButtonElement>('button[aria-label="Search by image"]')!;
  trigger.click();
  fixture.detectChanges();
  trigger.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  trigger.blur();
  fixture.detectChanges();
  expect(host.querySelector('file-dropzone')).not.toBeNull();
  trigger.click();
  fixture.detectChanges();
  expect(host.querySelector('file-dropzone')).toBeNull();
});

it('keeps focus in the search field when pressing a result and allows history removal', () => {
  const { host, fixture, resize } = setup();
  resize(true);
  const input = host.querySelector('input')!;
  input.focus();
  fixture.detectChanges();
  const row = host.querySelector('[role="row"]')!;
  const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
  row.dispatchEvent(press);
  expect(press.defaultPrevented).toBe(true);
  fixture.detectChanges();
  expect(document.activeElement).toBe(input);
  expect(row.isConnected).toBe(true);
  row.querySelector<HTMLButtonElement>('button[aria-label^="Remove "]')!.click();
  fixture.detectChanges();
  expect(row.isConnected).toBe(false);
  expect(host.querySelector('.anchored')).not.toBeNull();
});

it('shows the visual search prompt and keeps the selected photo when reopening', () => {
  const { host, fixture } = setup();
  const trigger = host.querySelector<HTMLButtonElement>('button[aria-label="Search by image"]')!;
  trigger.click();
  fixture.detectChanges();
  const prompt = () => host.querySelector('file-dropzone .content:not([hidden])')?.textContent?.trim();
  const title = host.querySelector('.anchored.visual h1')!;
  expect(title.hasAttribute('autofocus')).toBe(false);
  expect(title.hasAttribute('tabindex')).toBe(false);
  const preview = () => host.querySelector('file-dropzone .content:not([hidden]) [selected] img');
  expect(prompt()).toBe('Drop a photo or click to pick');
  const input = host.querySelector<HTMLInputElement>('input[type="file"]')!;
  Object.defineProperty(input, 'files', { value: [new File([], 'Paris.jpg', { type: 'image/jpeg' })] });
  input.dispatchEvent(new Event('change'));
  fixture.detectChanges();
  expect(preview()?.getAttribute('src')).toMatch(/^blob:/);
  const viewer = host.querySelector<HTMLDialogElement>('visual-search dialog')!;
  viewer.showModal = () => { viewer.open = true; };
  viewer.close = () => { viewer.open = false; };
  host.querySelector<HTMLButtonElement>('button.preview')!.click();
  fixture.detectChanges();
  expect(viewer.open).toBe(true);
  expect(viewer.querySelector('img')?.getAttribute('src')).toBe(preview()?.getAttribute('src'));
  viewer.querySelector('button')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  fixture.detectChanges();
  expect(viewer.isConnected).toBe(true);
  viewer.querySelector('button')!.click();
  expect(viewer.open).toBe(false);
  trigger.click();
  fixture.detectChanges();
  trigger.click();
  fixture.detectChanges();
  expect(preview()?.getAttribute('src')).toMatch(/^blob:/);
  host.querySelector<HTMLButtonElement>('button[aria-label="Remove photo"]')!.click();
  fixture.detectChanges();
  expect(preview()).toBeNull();
  expect(prompt()).toBe('Drop a photo or click to pick');
  expect(document.activeElement).toBe(host.querySelector('file-dropzone .picker'));
});

it('shows accepted formats inline and clears the error after a valid selection', () => {
  const alert = vi.fn();
  vi.stubGlobal('alert', alert);
  const { host, fixture } = setup();
  host.querySelector<HTMLButtonElement>('button[aria-label="Search by image"]')!.click();
  fixture.detectChanges();
  const input = host.querySelector<HTMLInputElement>('input[type="file"]')!;
  expect(input.accept).toBe('image/jpeg, image/png');
  const message = () => host.querySelector('visual-search .content:not([hidden]) [role="alert"]')?.textContent;
  const files = [new File([], 'note.txt', { type: 'text/plain' })];
  Object.defineProperty(input, 'files', { value: files });
  input.dispatchEvent(new Event('change'));
  fixture.detectChanges();
  expect(message()).toContain('JPEG, PNG');
  files[0] = new File([], 'photo.png', { type: 'image/png' });
  input.dispatchEvent(new Event('change'));
  fixture.detectChanges();
  expect(message()).toBe('');
  expect(host.querySelector('button.preview img')?.getAttribute('src')).toMatch(/^blob:/);
  expect(host.querySelector('button.submit')).toBeTruthy();
  expect(alert).not.toHaveBeenCalled();
});

it('replaces the visual search photo only after a valid drop', () => {
  const { host, fixture } = setup();
  host.querySelector<HTMLButtonElement>('button[aria-label="Search by image"]')!.click();
  fixture.detectChanges();
  const zone = host.querySelector('file-dropzone')!;
  const drop = (file: File) => {
    const event = new Event('drop', { cancelable: true });
    Object.defineProperty(event, 'dataTransfer', { value: { files: [file] } });
    zone.dispatchEvent(event);
    fixture.detectChanges();
  };
  const preview = () => zone.querySelector('button.preview img')?.getAttribute('src');
  const message = () => zone.querySelector('[selected] [role="alert"]')?.textContent;
  drop(new File([], 'first.png', { type: 'image/png' }));
  const original = preview();
  expect(original).toMatch(/^blob:/);
  drop(new File([], 'invalid.txt', { type: 'text/plain' }));
  expect(preview()).toBe(original);
  expect(message()).toContain('JPEG, PNG');
  const oversized = new File([], 'replacement.png', { type: 'image/png' });
  Object.defineProperty(oversized, 'size', { value: 5_120_001 });
  drop(oversized);
  expect(message()).toContain('File too large');
  expect(preview()).toBe(original);
  drop(new File([], 'next.jpg', { type: 'image/jpeg' }));
  expect(preview()).toMatch(/^blob:/);
  expect(preview()).not.toBe(original);
  expect(message()).toBe('');
});

it('lets the mobile sheet finish closing before removing visual search', async () => {
  const { fixture, host, bottomSheetQuery } = setup();
  bottomSheetQuery.matches = true;
  bottomSheetQuery.dispatchEvent(new Event('change'));
  const prototype = HTMLDialogElement.prototype;
  const original = Object.getOwnPropertyDescriptor(prototype, 'showModal');
  prototype.showModal = function () { this.open = true; };
  onTestFinished(() => {
    if (original) Object.defineProperty(prototype, 'showModal', original);
    else Reflect.deleteProperty(prototype, 'showModal');
  });
  const trigger = host.querySelector<HTMLButtonElement>('button[aria-label="Search by image"]')!;
  const focus = vi.spyOn(trigger, 'focus');
  trigger.click();
  expect(focus).not.toHaveBeenCalled();
  fixture.detectChanges();
  const sheet = host.querySelector<HTMLDialogElement>('bottom-sheet > dialog')!;
  expect(sheet.open).toBe(true);
  expect(sheet.querySelector('h3')?.textContent).toBe('Search by image');
  expect(sheet.querySelector('visual-search h1')).toBeNull();
  expect(sheet.querySelector('visual-search header')?.textContent).toContain('Find photographers with a similar style');
  expect(host.querySelector('.anchored.visual')).toBeNull();
  sheet.getAnimations = () => [];
  sheet.close = () => { sheet.open = false; };
  sheet.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  fixture.detectChanges();
  expect(sheet.isConnected).toBe(true);
  sheet.dispatchEvent(new Event('cancel', { cancelable: true }));
  await fixture.whenStable();
  fixture.detectChanges();
  expect(host.querySelector('bottom-sheet')).toBeNull();
});

it.each([true, false])('keeps focus on the combobox while navigating both grid actions (wide: %s)', wide => {
  const { host, fixture, resize, open, dialog, field } = setup();
  if (wide) resize(true);
  else open();
  const input = wide ? host.querySelector('input')! : field;
  input.focus();
  fixture.detectChanges();
  const press = (key: string) => {
    input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };
  const active = () => document.getElementById(input.getAttribute('aria-activedescendant') ?? '');
  expect(input.getAttribute('role')).toBe('combobox');
  expect(input.getAttribute('aria-controls')).toBe(host.querySelector('[role="grid"]')!.id);
  press('ArrowUp');
  expect(active()?.textContent.trim()).toBe('food');
  press('ArrowDown');
  expect(active()?.textContent.trim()).toBe('polaroid');
  press('ArrowRight');
  expect(active()?.getAttribute('aria-label')).toContain('Remove polaroid');
  press('ArrowLeft');
  expect(active()?.textContent.trim()).toBe('polaroid');
  press('ArrowRight');
  press('Enter');
  expect(fixture.componentInstance.history()).not.toContain('polaroid');
  expect(active()).toBeNull();
  expect(document.activeElement).toBe(input);
  press('ArrowDown');
  expect(active()?.textContent.trim()).toBe('martin caza');
  press('Enter');
  expect(fixture.componentInstance.query()).toBe('martin caza');
  expect(active()).toBeNull();
  expect(wide ? host.querySelector('.anchored') : dialog.open).toBeFalsy();
});

it('clears the active cell on filtering and reopens the grid with an arrow after Escape', () => {
  const { host, fixture, resize } = setup();
  resize(true);
  const input = host.querySelector('input')!;
  input.focus();
  fixture.detectChanges();
  const press = (key: string) => {
    input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    fixture.detectChanges();
  };
  press('ArrowDown');
  press('Escape');
  expect(input.getAttribute('aria-expanded')).toBe('false');
  expect(input.hasAttribute('aria-activedescendant')).toBe(false);
  press('ArrowDown');
  expect(input.hasAttribute('aria-activedescendant')).toBe(true);
  input.value = 'food';
  input.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  expect(input.hasAttribute('aria-activedescendant')).toBe(false);
  host.querySelector<HTMLButtonElement>('[role="gridcell"] button')!.click();
  fixture.detectChanges();
  expect(host.querySelector('.anchored')).toBeNull();
  expect(document.activeElement).toBe(input);
});

describe.each([true, false])('search navigation with wide layout %s', wide => {
  it.each(['Enter', 'submit', 'suggestion'])('opens search via %s', action => {
    const { navigate, fixture, host, resize, open, field, dialog } = setup();
    if (wide) resize(true);
    else open();
    const container = wide ? host : dialog;
    const input = wide ? host.querySelector('input')! : field;
    input.focus();
    input.value = action === 'suggestion' ? 'polar' : ' street photography ';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    if (action === 'Enter') {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    } else {
      const selector = action === 'submit' ? '[aria-label="submit query"]' : '[role="gridcell"] button';
      container.querySelector<HTMLButtonElement>(selector)!.click();
    }

    expect(navigate).toHaveBeenCalledExactlyOnceWith(['/search'], {
      queryParams: { q: action === 'suggestion' ? 'polaroid' : 'street photography' },
    });
  });
});
