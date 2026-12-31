import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { DatePicker, DateRange } from './date-picker';

const proto = HTMLDialogElement.prototype;
const original = Object.getOwnPropertyDescriptors(proto);

afterEach(() => {
  for (const key of ['showModal', 'close'] as const) {
    if (original[key]) Object.defineProperty(proto, key, original[key]);
    else Reflect.deleteProperty(proto, key);
  }
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function setup(selected: Date | null = null, mobile = false, detail = 0, range?: DateRange) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2028, 0, 30, 15));
  const media = { matches: mobile };
  vi.stubGlobal('matchMedia', () => media);
  const fixture = TestBed.createComponent(DatePicker);
  const picker = fixture.componentInstance;
  const host = fixture.nativeElement as HTMLElement;
  const trigger = document.createElement('button');
  host.append(trigger);
  picker.date.set(selected);
  if (range) {
    fixture.componentRef.setInput('selectionMode', 'range');
    picker.range.set(range);
  }
  trigger.addEventListener('click', event => picker.open(event));
  trigger.dispatchEvent(new MouseEvent('click', { detail }));
  Object.defineProperty(proto, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) { this.open = true; },
  });
  Object.defineProperty(proto, 'close', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = false;
      this.dispatchEvent(new Event('close'));
    },
  });
  fixture.detectChanges();
  const current = () => host.querySelector<HTMLButtonElement>('td button[tabindex="0"]')!;
  const press = (key: string) => {
    current().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    fixture.detectChanges();
  };
  const resize = (small: boolean) => {
    media.matches = small;
    window.dispatchEvent(new Event('resize'));
    fixture.detectChanges();
  };
  return { fixture, host, picker, trigger, current, press, resize };
}

it('starts on today, prevents past selections and moves across months', () => {
  const { host, current, press, picker, trigger } = setup();
  expect(host.querySelectorAll('td button:disabled')).toHaveLength(29);
  press('ArrowLeft');
  expect(current().getAttribute('aria-current')).toBe('date');
  press('ArrowRight');
  press('ArrowRight');
  expect(document.activeElement).toBe(current());
  current().click();
  expect(picker.date()).toEqual(new Date(2028, 1, 1));
  expect(picker.isOpen()).toBe(false);
  expect(document.activeElement).toBe(trigger);
});

it('clamps month navigation to leap day without committing on cancel', () => {
  const selected = new Date(2028, 0, 31);
  const { host, picker, press, current } = setup(selected);
  press('PageDown');
  expect(current().textContent.trim()).toBe('29');
  host.querySelector<HTMLButtonElement>('footer button:last-child')!.click();
  expect(picker.date()).toEqual(selected);
});

it('clears a selected date with Any date', () => {
  const { host, picker, current } = setup(new Date(2029, 0, 1));
  expect(current().parentElement?.getAttribute('aria-selected')).toBe('true');
  host.querySelector<HTMLButtonElement>('footer button')!.click();
  expect(picker.date()).toBeNull();
});

it('labels the mobile sheet and focuses the selected date', () => {
  const { host, current } = setup(new Date(2028, 1, 14), true);
  expect(host.querySelector('bottom-sheet dialog')?.getAttribute('aria-label')).toBe('Pick a date');
  expect(document.activeElement).toBe(current());
});

it('opens on a pointer click without moving focus to a day', () => {
  const { host, current } = setup(null, false, 1);
  expect(document.activeElement).toBe(host.querySelector('dialog[open] .calendar'));
  expect(document.activeElement).not.toBe(current());
});

it('uses the last interaction when restoring focus after selection', () => {
  const { current, picker, trigger } = setup();
  current().dispatchEvent(new Event('pointerdown', { bubbles: true }));
  current().click();
  expect(picker.pointerInteraction()).toBe(true);
  expect(document.activeElement).toBe(trigger);
});

it('restores keyboard focus after switching from a pointer to the keyboard', () => {
  const { current, picker, press } = setup(null, false, 1);
  press('ArrowRight');
  current().click();
  expect(picker.pointerInteraction()).toBe(false);
});

it('repositions the open panel when the toolbar changes rows without resetting focus', () => {
  const { host, trigger, current, resize } = setup();
  const panel = host.querySelector('dialog')!;
  vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(new DOMRect(160, 72, 120, 40));
  resize(false);
  expect(panel.style.getPropertyValue('--panel-left')).toBe('160px');
  expect(panel.style.getPropertyValue('--anchor-bottom')).toBe('112px');
  expect(document.activeElement).toBe(current());
});

it('keeps the browsed date when switching between the mobile sheet and panel', () => {
  const { host, current, press, resize } = setup(null, true);
  press('PageDown');
  resize(false);
  expect(host.querySelector('bottom-sheet')).toBeNull();
  expect(host.querySelector('dialog[open]')).not.toBeNull();
  expect(current().textContent.trim()).toBe('29');
  resize(true);
  expect(host.querySelector('bottom-sheet dialog[open]')).not.toBeNull();
  expect(current().textContent.trim()).toBe('29');
});

it('honours forced modes across resizes and returns to auto without losing the month', () => {
  const { fixture, host, resize, press, current } = setup();
  press('PageDown');
  fixture.componentRef.setInput('mode', 'sheet');
  fixture.detectChanges();
  resize(false);
  expect(host.querySelector('bottom-sheet dialog[open]')).not.toBeNull();
  fixture.componentRef.setInput('mode', 'panel');
  fixture.detectChanges();
  resize(true);
  expect(host.querySelector('bottom-sheet')).toBeNull();
  expect(host.querySelector('dialog[open]')).not.toBeNull();
  fixture.componentRef.setInput('mode', 'auto');
  fixture.detectChanges();
  expect(host.querySelector('bottom-sheet dialog[open]')).not.toBeNull();
  expect(current().textContent.trim()).toBe('29');
});

it('applies a custom breakpoint immediately in auto mode', () => {
  const { fixture, host } = setup();
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(width < 45rem)' }));
  fixture.componentRef.setInput('sheetBreakpoint', '45rem');
  fixture.detectChanges();
  expect(host.querySelector('bottom-sheet dialog[open]')).not.toBeNull();
});

it('aligns the panel to a separate anchor and returns focus to the trigger', () => {
  const { fixture, host, trigger, current } = setup();
  const panel = host.querySelector('dialog')!;
  const toolbar = document.createElement('section');
  vi.spyOn(toolbar, 'getBoundingClientRect').mockReturnValue(new DOMRect(30, 50, 700, 80));
  const calendar = panel.querySelector<HTMLElement>('.calendar')!;
  vi.spyOn(calendar, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 368, 449));
  fixture.componentRef.setInput('anchor', toolbar);
  fixture.componentRef.setInput('offsetX', '-1rem');
  fixture.componentRef.setInput('offsetY', '8px');
  fixture.detectChanges();
  expect(panel.style.getPropertyValue('--panel-height')).toBe('449px');
  expect(panel.style.getPropertyValue('--panel-left')).toBe('30px');
  expect(panel.style.getPropertyValue('--anchor-bottom')).toBe('130px');
  expect(panel.style.getPropertyValue('--panel-offset-x')).toBe('-1rem');
  expect(panel.style.getPropertyValue('--panel-offset-y')).toBe('8px');

  fixture.componentRef.setInput('alignment', 'center');
  fixture.detectChanges();
  expect(panel.style.getPropertyValue('--panel-left')).toBe('196px');

  fixture.componentRef.setInput('alignment', 'end');
  fixture.detectChanges();
  expect(panel.style.getPropertyValue('--panel-left')).toBe('362px');
  current().click();
  expect(document.activeElement).toBe(trigger);
});

it('does not refocus the trigger after a backdrop click, even with native focus restoration', () => {
  const { host, picker, trigger } = setup(null, false, 1);
  const panel = host.querySelector('dialog')!;
  vi.spyOn(panel, 'close').mockImplementation(() => {
    panel.open = false;
    trigger.focus();
    panel.dispatchEvent(new Event('close'));
  });
  panel.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true }));
  expect(picker.isOpen()).toBe(false);
  expect(document.activeElement).not.toBe(trigger);
});

it('localizes a Monday-first calendar and selected date without changing the selection', () => {
  const date = new Date(2028, 0, 31);
  const { fixture, host, picker, current } = setup(date);
  expect(picker.dateLabel()).toBe('Jan 31, 2028');
  expect(host.querySelector('th')?.textContent).toBe('Mon');
  fixture.componentRef.setInput('locale', 'fr-FR');
  fixture.detectChanges();
  expect(host.querySelector('h2')?.textContent).toBe('janvier 2028');
  expect(host.querySelector('th')?.textContent).toBe('lun.');
  expect(host.querySelector('th')?.getAttribute('aria-label')).toBe('lundi');
  expect(current().getAttribute('aria-label')).toBe('lundi 31 janvier 2028');
  expect(picker.dateLabel()).toBe('31 janv. 2028');
  expect(picker.date()).toBe(date);
});

function setupRange(range: DateRange = { start: null, end: null }) {
  const view = setup(null, false, 0, range);
  const day = (number: number) => Array.from(view.host.querySelectorAll<HTMLButtonElement>('td button'))
    .find(button => button.textContent.trim() === String(number))!;
  const click = (button: HTMLButtonElement) => {
    button.click();
    view.fixture.detectChanges();
  };
  const action = (label: string) => Array.from(view.host.querySelectorAll<HTMLButtonElement>('footer button'))
    .find(button => button.textContent.trim() === label)!;
  return { ...view, day, click, action };
}

it('previews without committing and applies a localized range across two months', () => {
  const { picker, host, day, click, press, action, fixture } = setupRange();
  fixture.componentRef.setInput('locale', 'fr-FR');
  click(day(30));
  expect(action('Apply').disabled).toBe(true);
  press('ArrowRight');
  press('ArrowRight');
  day(3).dispatchEvent(new Event('pointerenter'));
  fixture.detectChanges();
  expect(day(2).parentElement?.dataset['range']).toBe('preview');
  expect(day(2).parentElement?.getAttribute('aria-selected')).toBe('false');
  click(day(3));
  expect(host.querySelectorAll('td[aria-selected="true"]')).toHaveLength(3);
  expect(picker.dateLabel()).toBeNull();
  expect(picker.range()).toEqual({ start: null, end: null });
  click(action('Apply'));
  const start = new Date(2028, 0, 30);
  const end = new Date(2028, 1, 3);
  expect(picker.range()).toEqual({ start, end });
  expect(picker.dateLabel()).toBe(new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).formatRange(start, end));
  expect(picker.date()).toBeNull();
  expect(picker.isOpen()).toBe(false);
});

it('restarts on an earlier day or a third click, and discards edits on cancel', () => {
  const original = { start: new Date(2028, 1, 3), end: new Date(2028, 1, 8) };
  const { day, click, picker, action, trigger } = setupRange(original);
  click(day(15));
  click(day(11));
  expect(action('Apply').disabled).toBe(true);
  click(day(13));
  expect(day(12).parentElement?.dataset['range']).toBe('middle');
  click(day(18));
  expect(action('Apply').disabled).toBe(true);
  click(action('Cancel'));
  expect(picker.range()).toEqual(original);
  click(trigger);
  expect(day(3).parentElement?.dataset['range']).toBe('start');
  expect(day(8).parentElement?.dataset['range']).toBe('end');
});

it('keeps a pending range through sheet transitions and supports one-day events', () => {
  const { picker, resize, current, click, action } = setupRange();
  click(current());
  resize(true);
  expect(action('Apply').disabled).toBe(true);
  click(current());
  resize(false);
  click(action('Apply'));
  expect(picker.range()).toEqual({ start: new Date(2028, 0, 30), end: new Date(2028, 0, 30) });
});

it('only clears the confirmed range after Apply', () => {
  const original = { start: new Date(2028, 1, 3), end: new Date(2028, 1, 8) };
  const { picker, action, click } = setupRange(original);
  click(action('Any date'));
  expect(picker.range()).toEqual(original);
  click(action('Apply'));
  expect(picker.range()).toEqual({ start: null, end: null });
  expect(picker.dateLabel()).toBeNull();
});

it('shows abbreviated months in the range header as they are selected', () => {
  const { host, click, day, press } = setupRange();
  const label = () => host.querySelector('[role="status"]')?.textContent;
  expect(label()).toBe('');
  click(day(30));
  expect(label()).toBe('Jan 30, 2028 -');
  press('PageDown');
  click(day(5));
  expect(label()).toBe('Jan 30, 2028 - Feb 5, 2028');
});

it('uses inclusive local day bounds, clamps the month and disables Today', () => {
  const { host, fixture, current, press, picker } = setup();
  fixture.componentRef.setInput('minDate', new Date(2028, 1, 10, 18));
  fixture.componentRef.setInput('maxDate', new Date(2028, 1, 12, 8));
  fixture.detectChanges();
  expect(host.querySelectorAll('td button:enabled')).toHaveLength(3);
  expect(host.querySelectorAll('header button:disabled')).toHaveLength(2);
  expect(host.querySelector('footer button:nth-child(2):disabled')).not.toBeNull();
  expect(current().textContent.trim()).toBe('10');
  press('ArrowLeft');
  expect(current().textContent.trim()).toBe('10');
  press('ArrowRight');
  press('ArrowRight');
  press('ArrowRight');
  expect(current().textContent.trim()).toBe('12');
  current().click();
  expect(picker.date()).toEqual(new Date(2028, 1, 12));
});

it('allows earlier dates with an explicit minimum and skips filtered days in both directions', () => {
  const { host, fixture, current, press } = setup();
  fixture.componentRef.setInput('minDate', new Date(2028, 0, 1));
  fixture.componentRef.setInput('dateFilter', (day: Date) => day.getDay() !== 0 && day.getDay() !== 6);
  fixture.detectChanges();
  expect(host.querySelector('footer button:nth-child(2):disabled')).not.toBeNull();
  expect(current().textContent.trim()).toBe('31');
  press('ArrowLeft');
  expect(current().textContent.trim()).toBe('28');
  press('ArrowRight');
  expect(current().textContent.trim()).toBe('31');
});

it('allows browsing out of a month with no selectable days', () => {
  const { host, fixture, current } = setup();
  fixture.componentRef.setInput('dateFilter', (day: Date) => day.getMonth() !== 0);
  fixture.detectChanges();
  expect(current()).toBeNull();
  expect(host.querySelector('td button:enabled')).toBeNull();
  host.querySelector<HTMLButtonElement>('[aria-label="Next month"]')!.click();
  fixture.detectChanges();
  expect(current().disabled).toBe(false);
  expect(host.querySelector('h2')?.textContent).toBe('February 2028');
});

it('restarts a range across a blocked day and rechecks reactive availability before Apply', () => {
  const { fixture, day, click, press, action, picker, host } = setupRange();
  const blocked = signal(new Set([31]));
  fixture.componentRef.setInput('dateFilter', (date: Date) => !blocked().has(date.getDate()));
  fixture.detectChanges();
  click(day(30));
  press('ArrowRight');
  expect(host.querySelector('h2')?.textContent).toBe('February 2028');
  expect(host.querySelector('[data-range="preview-end"]')).toBeNull();
  click(day(2));
  expect(action('Apply').disabled).toBe(true);
  expect(day(2).parentElement?.dataset['range']).toBe('only');
  click(day(5));
  expect(action('Apply').disabled).toBe(false);
  blocked.set(new Set([3]));
  fixture.detectChanges();
  expect(day(3).disabled).toBe(true);
  expect(action('Apply').disabled).toBe(true);
  click(action('Apply'));
  expect(picker.isOpen()).toBe(true);
  expect(picker.range()).toEqual({ start: null, end: null });
});

it('keeps clearing available when bounds exclude every date', () => {
  const { fixture, host, picker } = setup(new Date(2028, 1, 10));
  fixture.componentRef.setInput('maxDate', new Date(2028, 0, 29));
  fixture.detectChanges();
  expect(host.querySelector('td button:enabled')).toBeNull();
  host.querySelector<HTMLButtonElement>('footer button')!.click();
  expect(picker.date()).toBeNull();
});
