import { TestBed } from '@angular/core/testing';
import { emptyCriteria, SearchFilters } from './search-filters';

const proto = HTMLDialogElement.prototype;
const original = Object.getOwnPropertyDescriptors(proto);

afterEach(() => {
  for (const key of ['showModal', 'close'] as const) {
    if (original[key]) Object.defineProperty(proto, key, original[key]);
    else Reflect.deleteProperty(proto, key);
  }
  vi.unstubAllGlobals();
});

function setup() {
  const media = Object.assign(new EventTarget(), { matches: false });
  const matchMedia = vi.fn(() => media);
  vi.stubGlobal('matchMedia', matchMedia);
  proto.showModal = function () { this.open = true; };
  proto.close = function () { this.open = false; };
  const fixture = TestBed.createComponent(SearchFilters);
  const host = fixture.nativeElement as HTMLElement;
  fixture.detectChanges();
  return { fixture, host, media, matchMedia };
}

it('switches open filters at 40rem and stays closed after dismissal', async () => {
  const { fixture, host, media, matchMedia } = setup();
  expect(matchMedia).toHaveBeenCalledWith('(width <= 40rem)');
  expect(host.querySelector('dialog')).toBeNull();

  fixture.componentInstance.open();
  fixture.detectChanges();
  expect(host.querySelector('overlay-dialog dialog[open]')).toBeTruthy();

  const resize = (matches: boolean) => {
    media.matches = matches;
    media.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  };
  resize(true);
  expect(host.querySelector('overlay-dialog')).toBeNull();
  expect(host.querySelector('bottom-sheet dialog[open]')?.getAttribute('aria-label')).toBe('Filters');
  resize(false);
  expect(host.querySelector('overlay-dialog dialog[open]')).toBeTruthy();

  host.querySelector<HTMLButtonElement>('button[aria-label="Close filters"]')!.click();
  fixture.detectChanges();
  expect(host.querySelector('dialog')).toBeNull();

  resize(true);
  fixture.componentInstance.open();
  fixture.detectChanges();
  const sheet = host.querySelector('dialog')!;
  sheet.getAnimations = () => [];
  expect(sheet.querySelector('[aria-label="Close filters"]')).toBeNull();
  sheet.querySelector<HTMLButtonElement>('button[aria-label="Close"]')!.click();
  await fixture.whenStable();
  resize(false);
  expect(host.querySelector('dialog')).toBeNull();
});

it('applies the draft only on submit, discards cancelled edits and resets all controls', () => {
  const { fixture, host } = setup();
  const filters = fixture.componentInstance;
  const open = () => {
    filters.open();
    fixture.detectChanges();
  };
  const submit = () => {
    host.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    fixture.detectChanges();
  };
  open();
  const location = host.querySelector<HTMLInputElement>('input[type="text"]')!;
  location.value = ' Toulouse ';
  location.dispatchEvent(new Event('input'));
  host.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
  host.querySelector<HTMLInputElement>('input[aria-label="3 stars"]')!.click();
  fixture.detectChanges();
  expect(filters.criteria()).toEqual(emptyCriteria());
  submit();
  expect(filters.criteria()).toEqual({ ...emptyCriteria(), location: 'Toulouse', flexible: true, rating: 3 });

  open();
  host.querySelector<HTMLButtonElement>('.actions button[type="button"]')!.click();
  filters.close();
  fixture.detectChanges();
  open();
  expect(host.querySelector<HTMLInputElement>('input[type="text"]')!.value).toBe('Toulouse');
  expect(host.querySelectorAll('input:checked')).toHaveLength(2);
  host.querySelector<HTMLButtonElement>('.actions button[type="button"]')!.click();
  fixture.detectChanges();
  submit();
  expect(filters.criteria()).toEqual(emptyCriteria());
});

it('prevents an inverted budget and accepts zero as a minimum', () => {
  const { fixture, host } = setup();
  fixture.componentInstance.open();
  fixture.detectChanges();
  const [minimum, maximum] = host.querySelectorAll<HTMLInputElement>('input[type="number"]');
  const enter = (input: HTMLInputElement, amount: string) => {
    input.value = amount;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  enter(minimum, '400');
  enter(maximum, '325');
  const apply = host.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  expect(apply.disabled).toBe(true);
  expect(host.querySelector('[role="alert"]')?.textContent).toContain('Maximum budget');
  enter(minimum, '0');
  apply.click();
  expect(fixture.componentInstance.criteria()).toMatchObject({ minimum: 0, maximum: 325 });
});

it('tracks pointer focus without hiding keyboard focus on Tab or Shift+Tab', () => {
  const { fixture, host } = setup();
  const filters = fixture.componentInstance;
  const pointerFocus = () => host.classList.contains('pointer-focus');
  filters.open(new MouseEvent('click', { detail: 1 }));
  fixture.detectChanges();
  expect(pointerFocus()).toBe(true);

  const field = host.querySelector('input')!;
  const key = (key: string, shiftKey = false) => {
    field.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true }));
    fixture.detectChanges();
  };
  key('a');
  expect(pointerFocus()).toBe(true);
  key('Tab');
  expect(pointerFocus()).toBe(false);
  field.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  fixture.detectChanges();
  expect(pointerFocus()).toBe(true);
  key('Tab', true);
  expect(pointerFocus()).toBe(false);

  filters.close();
  fixture.detectChanges();
  filters.open(new MouseEvent('click', { detail: 0 }));
  fixture.detectChanges();
  expect(pointerFocus()).toBe(false);
});

it('finishes editing Location, Min and Max on Enter without moving to another field or applying', () => {
  const { fixture, host } = setup();
  fixture.componentInstance.open();
  fixture.detectChanges();
  const location = host.querySelector<HTMLInputElement>('input[type="text"]')!;
  const [min, max] = host.querySelectorAll<HTMLInputElement>('input[type="number"]');
  const enter = (input: HTMLInputElement, isComposing = false) => {
    const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, isComposing });
    input.dispatchEvent(event);
    return event.defaultPrevented;
  };

  location.focus();
  expect(enter(location, true)).toBe(false);
  expect(document.activeElement).toBe(location);
  expect(enter(location)).toBe(true);
  expect(document.activeElement).not.toBe(location);
  min.focus();
  expect(enter(min)).toBe(true);
  expect(document.activeElement).not.toBe(min);
  expect(document.activeElement).not.toBe(max);
  max.focus();
  expect(enter(max)).toBe(true);
  expect(document.activeElement).not.toBe(max);
  expect(host.querySelector('dialog[open]')).toBeTruthy();
});

it('clears only the minimum rating when the selected star is clicked again', () => {
  const { fixture, host } = setup();
  const filters = fixture.componentInstance;
  filters.criteria.set({ ...emptyCriteria(), location: 'Toulouse', minimum: 100, rating: 1 });
  filters.open();
  fixture.detectChanges();
  host.querySelector<HTMLInputElement>('input[type="radio"]:checked')!.click();
  fixture.detectChanges();
  expect(filters.criteria().rating).toBe(1);
  host.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
  expect(filters.criteria()).toEqual({ ...emptyCriteria(), location: 'Toulouse', minimum: 100 });
});
