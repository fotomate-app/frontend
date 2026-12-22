import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { PhotoStack } from './photo-stack';

it('marks the previous preview across the loop boundary', () => {
  const fixture = TestBed.createComponent(PhotoStack);
  fixture.componentRef.setInput('photoURLs', ['/a.jpg', '/b.jpg', '/c.jpg']);
  fixture.detectChanges();
  const stack = fixture.nativeElement as HTMLElement;
  const previous = () => Array.from(stack.querySelectorAll('img.previous'));

  expect(previous()).toEqual([stack.lastElementChild]);
  fixture.componentRef.setInput('currentCardIndex', 1);
  fixture.detectChanges();
  expect(previous()).toEqual([stack.firstElementChild]);
});

it('hides only the previous photo when showPrevious is false', () => {
  const fixture = TestBed.createComponent(PhotoStack);
  fixture.componentRef.setInput('photoURLs', ['/a.jpg', '/b.jpg', '/c.jpg']);
  fixture.componentRef.setInput('currentCardIndex', 1);
  fixture.detectChanges();
  const stack = fixture.nativeElement as HTMLElement;
  expect(stack.firstElementChild?.tagName).toBe('IMG');
  const opacities = () => Array.from(stack.querySelectorAll('img'), (img) => img.style.opacity);

  expect(opacities()).toEqual(['0.3', '1', '0.3']);

  fixture.componentRef.setInput('showPrevious', false);
  fixture.detectChanges();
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
    const stack = fixture.nativeElement as HTMLElement;
    Object.defineProperty(stack, 'offsetWidth', { value: 100 });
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
    expect(wheel(10)).toBe(false);
    expect(card.dragX()).toBe(-10);
    wheel(10);
    expect(card.currentCardIndex()).toBe(1);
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

  it('keeps diagonal scrolling on the page even when momentum drifts sideways', () => {
    const { card, wheel } = setup();
    expect(wheel(2, 0)).toBe(true);
    expect(wheel(60, 40)).toBe(true);
    vi.advanceTimersByTime(100);
    expect(wheel(70, 5)).toBe(true);
    vi.advanceTimersByTime(100);
    expect(wheel(60)).toBe(true);
    expect(card.currentCardIndex()).toBe(0);
    expect(card.dragging()).toBe(false);
    vi.advanceTimersByTime(160);
    wheel(60);
    expect(card.currentCardIndex()).toBe(1);
  });

  it('keeps the horizontal axis through vertical drift and momentum', () => {
    const { card, wheel } = setup();
    wheel(15);
    expect(wheel(0, 40)).toBe(false);
    expect(card.dragX()).toBe(-15);
    expect(wheel(5, 40)).toBe(false);
    expect(card.currentCardIndex()).toBe(1);
    expect(wheel(0, 60)).toBe(false);
    vi.advanceTimersByTime(160);
    expect(wheel(0, 60)).toBe(true);
  });

  it('leaves vertical scrolling and zoom alone and resets short drags at the edge', () => {
    const { fixture, card, wheel } = setup();
    fixture.componentRef.setInput('infinite', false);
    expect(wheel(20, 40)).toBe(true);
    expect(wheel(60, 0, true)).toBe(true);
    vi.advanceTimersByTime(160);
    wheel(-10);
    expect(card.dragX()).toBe(3);
    vi.advanceTimersByTime(200);
    expect(card.dragX()).toBe(0);
    expect(card.currentCardIndex()).toBe(0);
  });
});

describe('PhotoStack pointer gestures', () => {
  function setup() {
    const fixture = TestBed.createComponent(PhotoStack);
    fixture.componentRef.setInput('photoURLs', ['/a.jpg', '/b.jpg']);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    Object.defineProperty(host, 'offsetWidth', { value: 100 });
    host.setPointerCapture = vi.fn();
    const pointer = (type: string, clientX: number, pointerId = 1, clientY = 0) =>
      host.firstElementChild?.dispatchEvent(
        Object.assign(new MouseEvent(type, { bubbles: true, clientX, clientY }), { pointerId }),
      );
    pointer('pointerdown', 100);
    expect(host.setPointerCapture).toHaveBeenCalledWith(1);
    const touchMove = () =>
      host.dispatchEvent(
        Object.assign(new Event('touchmove', { cancelable: true }), { touches: [{}] }),
      );
    const scroll = () =>
      host.dispatchEvent(new WheelEvent('wheel', { deltaY: 40, cancelable: true }));
    return { card: fixture.componentInstance, pointer, touchMove, scroll };
  }

  it('advances once as soon as the captured pointer moves 20% of the stack width', () => {
    const { card, pointer } = setup();
    pointer('pointermove', 60, 2);
    expect(card.currentCardIndex()).toBe(0);
    pointer('pointermove', 81);
    expect(card.currentCardIndex()).toBe(0);
    pointer('pointermove', 80);
    expect(card.currentCardIndex()).toBe(1);
    expect(card.dragging()).toBe(false);
    pointer('pointermove', 60);
    pointer('pointerup', 60);
    pointer('lostpointercapture', 60);
    expect(card.currentCardIndex()).toBe(1);
  });

  it('blocks vertical movement from horizontal intent until release, even after advancing', () => {
    const { card, pointer, touchMove, scroll } = setup();
    expect(touchMove()).toBe(true);
    pointer('pointermove', 90);
    expect(touchMove()).toBe(false);
    expect(scroll()).toBe(false);
    pointer('pointermove', 80, 1, 60);
    expect(card.currentCardIndex()).toBe(1);
    expect(touchMove()).toBe(false);
    expect(scroll()).toBe(false);
    pointer('pointerup', 80);
    expect(touchMove()).toBe(true);
    expect(scroll()).toBe(true);
  });

  it('recognizes a short flick on release', () => {
    const { card, pointer } = setup();
    pointer('pointerup', 120);
    expect(card.currentCardIndex()).toBe(1);
  });

  it('ignores jitter and sideways drift during vertical scrolling', () => {
    const { card, pointer } = setup();
    pointer('pointerup', 96);
    expect(card.currentCardIndex()).toBe(0);
    pointer('pointerdown', 100);
    pointer('pointermove', 90, 1, 25);
    pointer('pointerup', 40, 1, 30);
    expect(card.currentCardIndex()).toBe(0);
  });

  it('resets a cancelled drag without advancing', () => {
    const { card, pointer } = setup();
    pointer('pointermove', 95);
    expect(card.dragX()).toBe(-5);
    pointer('pointercancel', 60);
    pointer('lostpointercapture', 60);
    expect(card.dragX()).toBe(0);
    expect(card.currentCardIndex()).toBe(0);
  });
});
