import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { PhotoStack } from './photo-stack';

it('switches layout and hides only the previous photo when showPrevious is false', () => {
  const fixture = TestBed.createComponent(PhotoStack);
  fixture.componentRef.setInput('photoURLs', ['/a.jpg', '/b.jpg', '/c.jpg']);
  fixture.componentRef.setInput('currentCardIndex', 1);
  fixture.detectChanges();
  const stack = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.stack')!;
  const opacities = () => Array.from(stack.querySelectorAll('img'), img => img.style.opacity);

  expect(stack.classList.contains('next-only')).toBe(false);
  expect(opacities()).toEqual(['0.3', '1', '0.3']);

  fixture.componentRef.setInput('showPrevious', false);
  fixture.detectChanges();
  expect(stack.classList.contains('next-only')).toBe(true);
  expect(opacities()).toEqual(['0', '1', '0.3']);
});

describe('PhotoStack wheel gestures', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  function setup() {
    const fixture = TestBed.createComponent(PhotoStack);
    fixture.componentRef.setInput('photoURLs', ['/a.jpg', '/b.jpg', '/c.jpg']);
    fixture.detectChanges();
    const stack = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.stack')!;
    Object.defineProperty(stack, 'offsetWidth', { value: 200 });
    vi.useFakeTimers();
    const wheel = (deltaX: number, deltaY = 0, ctrlKey = false) =>
      stack.dispatchEvent(new WheelEvent('wheel', { deltaX, deltaY, ctrlKey, cancelable: true }));
    return { fixture, card: fixture.componentInstance, wheel };
  }

  it('wraps previews and swipes in both directions only when infinite is enabled', () => {
    const { fixture, card, wheel } = setup();
    fixture.componentRef.setInput('photoURLs', ['/a.jpg', '/b.jpg', '/c.jpg', '/d.jpg']);
    fixture.componentRef.setInput('infinite', false);
    wheel(-60);
    expect(card.currentCardIndex()).toBe(0);
    expect(card.isRendered(3)).toBe(false);

    fixture.componentRef.setInput('infinite', true);
    expect(card.isRendered(3)).toBe(true);
    expect(card.opacity(3)).toBe(0.3);
    vi.advanceTimersByTime(200);
    wheel(-60);
    expect(card.currentCardIndex()).toBe(3);
    expect(card.opacity(0)).toBe(0.3);
    expect(card.transform(0)).toContain('translate(26%');
    wheel(60);
    expect(card.currentCardIndex()).toBe(0);
  });

  it('keeps the next preview for two photos and disables looping for one', () => {
    const { fixture, card, wheel } = setup();
    fixture.componentRef.setInput('infinite', true);
    fixture.componentRef.setInput('showPrevious', false);
    fixture.componentRef.setInput('photoURLs', ['/a.jpg', '/b.jpg']);
    wheel(60);
    expect(card.opacity(0)).toBe(0.3);
    fixture.componentRef.setInput('photoURLs', ['/a.jpg']);
    expect(card.hasNext()).toBe(false);
    expect(card.hasPrev()).toBe(false);
  });

  it('tracks horizontal movement and advances once per gesture including momentum', () => {
    const { card, wheel } = setup();
    expect(wheel(30)).toBe(false);
    expect(card.dragX()).toBe(-30);
    wheel(25);
    wheel(80);
    expect(card.currentCardIndex()).toBe(1);
    expect(card.dragging()).toBe(false);
    vi.advanceTimersByTime(200);
    wheel(-60);
    expect(card.currentCardIndex()).toBe(0);
  });

  it('accepts a second burst while the first swipe is slowing down', () => {
    const { card, wheel } = setup();
    for (const delta of [60, 45, 28, 12, 6, 7, 4]) wheel(delta);
    expect(card.currentCardIndex()).toBe(1);
    expect(card.dragging()).toBe(false);
    wheel(18);
    expect(card.dragX()).toBe(-18);
    wheel(35);
    expect(card.currentCardIndex()).toBe(2);
  });

  it('accepts an immediate reversal while ignoring tiny direction changes', () => {
    const { card, wheel } = setup();
    wheel(60);
    wheel(-1);
    expect(card.dragging()).toBe(false);
    wheel(-55);
    expect(card.currentCardIndex()).toBe(0);
  });

  it('leaves vertical scrolling and zoom alone and resets short drags at the edge', () => {
    const { fixture, card, wheel } = setup();
    fixture.componentRef.setInput('infinite', false);
    expect(wheel(20, 40)).toBe(true);
    expect(wheel(60, 0, true)).toBe(true);
    wheel(-20);
    expect(card.dragX()).toBe(6);
    vi.advanceTimersByTime(200);
    expect(card.dragX()).toBe(0);
    expect(card.currentCardIndex()).toBe(0);
  });
});
