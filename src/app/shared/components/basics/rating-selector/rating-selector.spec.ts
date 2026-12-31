import { TestBed } from '@angular/core/testing';
import { RatingSelector } from './rating-selector';

function setup() {
  const fixture = TestBed.createComponent(RatingSelector);
  fixture.componentRef.setInput('ariaLabel', 'Rating');
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const [first, second] = host.querySelectorAll('input');
  return { fixture, host, first, second, value: fixture.componentInstance.value };
}

it('keeps the selection by default and clears the checked radio and preview when enabled', () => {
  const { fixture, host, first, second, value } = setup();
  first.click();
  fixture.detectChanges();
  first.click();
  expect(value()).toBe(1);

  fixture.componentRef.setInput('clearable', true);
  fixture.detectChanges();
  second.click();
  fixture.detectChanges();
  expect(value()).toBe(2);
  second.closest('label')!.dispatchEvent(new Event('pointerenter'));
  second.click();
  fixture.detectChanges();
  expect(value()).toBeNull();
  expect(host.querySelector(':checked')).toBeNull();
  expect(host.querySelector('.filled')).toBeNull();
});

it.each(['Delete', 'Backspace'])('clears with %s while retaining keyboard focus', key => {
  const { fixture, first, value } = setup();
  fixture.componentRef.setInput('clearable', true);
  fixture.detectChanges();
  first.focus();
  first.click();
  fixture.detectChanges();
  const event = new KeyboardEvent('keydown', { key, cancelable: true });
  first.dispatchEvent(event);
  fixture.detectChanges();
  expect(event.defaultPrevented).toBe(true);
  expect(value()).toBeNull();
  expect(first.checked).toBe(false);
  expect(document.activeElement).toBe(first);
});
