import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SegmentedControl, SegmentOption } from './segmented-control';

@Component({
  imports: [SegmentedControl],
  template: `
    <segmented-control label="Media" [options]="options()" [(selected)]="selection" />
  `,
})
class Host {
  readonly options = signal<SegmentOption[]>([
    { value: 'all', label: 'All' },
    { value: 'photos', label: 'Photos' },
    { value: 'videos', label: 'Videos', icon: 'play' },
  ]);
  readonly selection = signal('photos');
}

function setup() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const element = fixture.nativeElement as HTMLElement;
  return { fixture, element, host: fixture.componentInstance };
}

it('binds a named radio group and updates the selection for an icon option', () => {
  const { fixture, element, host } = setup();
  const radios = element.querySelectorAll('input');
  expect(element.querySelector('[role="radiogroup"]')?.getAttribute('aria-label')).toBe('Media');
  expect(radios).toHaveLength(3);
  expect(radios[1].checked).toBe(true);
  expect(radios[2].labels?.[0].textContent?.trim()).toBe('Videos');
  radios[2].click();
  fixture.detectChanges();
  expect(host.selection()).toBe('videos');
  expect(radios[1].checked).toBe(false);
  expect(radios[2].checked).toBe(true);
});

it('tracks the selected value across reordering and external changes', () => {
  const { fixture, element, host } = setup();
  host.selection.set('videos');
  host.options.update(options => [...options].reverse());
  fixture.detectChanges();
  expect(element.querySelector('input')?.checked).toBe(true);
  expect(element.querySelector<HTMLElement>('.indicator')?.style.getPropertyValue('--index')).toBe('0');
});

it('leaves the parent value intact when its option disappears', () => {
  const { fixture, element, host } = setup();
  host.options.update(options => options.slice(0, 1));
  fixture.detectChanges();
  expect(element.querySelector(':checked')).toBeNull();
  expect(element.querySelector('.indicator')).toBeNull();
  expect(host.selection()).toBe('photos');
  host.options.set([]);
  fixture.detectChanges();
  expect(element.querySelector('[role="radiogroup"]')).toBeNull();
});
