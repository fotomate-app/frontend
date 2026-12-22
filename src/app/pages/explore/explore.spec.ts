import { afterEach, vi } from 'vitest';
import { signal } from '@angular/core';
import { DeferBlockBehavior, DeferBlockState, TestBed } from '@angular/core/testing';
import { ROUTER_OUTLET_DATA } from '@angular/router';
import { defaultState } from '../../shared/components/nav-bar/nav-bar';
import { Explore } from './explore';

afterEach(() => {
  vi.restoreAllMocks();
});

it.each([1, 2, 4, 5])('prioritizes all %i initially visible cards across pagination', async visible => {
  const bounds = HTMLElement.prototype.getBoundingClientRect;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    if (!this.matches('explore-card')) return bounds.call(this);
    const index = Array.from(this.parentElement!.children).indexOf(this);
    const top = window.innerHeight + (index - visible) * 10;
    return new DOMRect(0, top, 300, 500);
  });
  TestBed.configureTestingModule({
    deferBlockBehavior: DeferBlockBehavior.Manual,
    providers: [{ provide: ROUTER_OUTLET_DATA, useValue: signal({ navBarState: signal(defaultState) }) }],
  });
  const fixture = TestBed.createComponent(Explore);
  const root = fixture.nativeElement as HTMLElement;
  fixture.detectChanges();
  fixture.detectChanges();
  expect(root.querySelectorAll('explore-card')).toHaveLength(5);
  const button = root.querySelector<HTMLButtonElement>('.cards-section > button')!;
  button.click();
  fixture.detectChanges();
  expect(await fixture.getDeferBlocks()).toHaveLength(5);
  button.click();
  fixture.detectChanges();
  expect(root.contains(button)).toBe(false);
  for (const block of await fixture.getDeferBlocks()) {
    await block.render(DeferBlockState.Complete);
  }
  expect(root.querySelectorAll('explore-card')).toHaveLength(15);
  const stacks = root.querySelectorAll('photo-stack');
  stacks.forEach((stack, index) => {
    const expected = index >= visible ? 0 : visible > 3 ? 2 : 3;
    expect(stack.querySelectorAll('img[fetchpriority="high"]')).toHaveLength(expected);
    expect(stack.querySelector('img')?.getAttribute('loading')).toBe(index < visible ? 'eager' : 'lazy');
  });
});
