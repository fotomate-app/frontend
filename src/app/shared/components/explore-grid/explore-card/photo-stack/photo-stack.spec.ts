import { WheelTrace } from '../../../../directives/wheel-trace';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { PhotoStack } from './photo-stack';

const photos = ['a', 'b', 'c', 'd'].map((id) => ({ id, url: `/${id}.jpg`, alt: id }));

it('marks the previous preview across the loop boundary', () => {
  const fixture = TestBed.createComponent(PhotoStack);
  fixture.componentRef.setInput('photos', photos.slice(0, 3));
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
  fixture.componentRef.setInput('photos', photos.slice(0, 3));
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

  function setup(width = 100) {
    const fixture = TestBed.createComponent(PhotoStack);
    fixture.componentRef.setInput('photos', photos.slice(0, 3));
    fixture.detectChanges();
    const stack = fixture.nativeElement as HTMLElement;
    Object.defineProperty(stack, 'offsetWidth', { value: width });
    vi.useFakeTimers();
    let time = 0;
    const wheel = (deltaX: number, deltaY = 0, ctrlKey = false, gapMs = 8) => {
      const event = new WheelEvent('wheel', { deltaX, deltaY, ctrlKey, cancelable: true });
      time += gapMs;
      Object.defineProperty(event, 'timeStamp', { value: time });
      return stack.dispatchEvent(event);
    };
    return { fixture, card: fixture.componentInstance, wheel };
  }

  it('lets the browser pan across photos while pinch-zoomed', () => {
    const { wheel, card } = setup();
    const viewport = { scale: 2 };
    vi.stubGlobal('visualViewport', viewport);
    try {
      expect(wheel(80, 2)).toBe(true);
      expect(wheel(-80, 2)).toBe(true);
      expect(card.currentCardIndex()).toBe(0);
      viewport.scale = 1;
      expect(wheel(80, 2)).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('records single-event restarts and preserves animation settings on reset', () => {
    TestBed.configureTestingModule({ providers: [WheelTrace] });
    const trace = TestBed.inject(WheelTrace);
    trace.enabled.set(true);
    const { wheel, fixture } = setup();
    wheel(25);
    wheel(12);
    wheel(25, 0, false, 50);
    expect(trace.commits()).toBe(2);
    expect(trace.latest()).toMatchObject({ restart: 'large tick', index: 2, gap: 50 });
    trace.animationsDisabled.set(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.classList.contains('no-transitions')).toBe(true);
    trace.reset();
    expect(trace.commits()).toBe(0);
    expect(trace.graph()).toEqual([]);
    expect(trace.animationsDisabled()).toBe(true);
  });

  it('ignores a strong rebound within one MacBook flick', () => {
    const { card, wheel } = setup(477);
    for (const [delta, gap] of [
      [17, 17], [60, 17], [475, 33], [424, 52], [117, 18], [274, 0], [488, 7],
    ]) {
      wheel(delta, 0, false, gap);
    }
    expect(card.currentCardIndex()).toBe(1);
    expect(card.dragging()).toBe(false);
  });

  it.each([
    { gap: 34, burst: [47, 61, 316] },
    { gap: 58, burst: [59, 45, 419, 688] },
  ])('recognizes a flick interrupting momentum after $gap ms', ({ gap, burst }) => {
    const { card, wheel } = setup(477);
    for (const delta of [378, 249, 240, 233]) wheel(delta);
    burst.forEach((delta, i) => wheel(delta, 0, false, i === 0 ? gap : 16));
    expect(card.currentCardIndex()).toBe(2);
  });

  it.each([1, -1])('loops through four photos without waiting for momentum (direction %i)', (direction) => {
    const { fixture, card, wheel } = setup();
    fixture.componentRef.setInput('photos', photos);
    fixture.componentRef.setInput('infinite', true);
    for (let step = 1; step <= 5; step++) {
      for (const delta of [14, 40, 60, 32, 8]) wheel(direction * delta);
      expect(card.currentCardIndex()).toBe((8 + direction * step) % 4);
    }
  });

  it('ignores continued acceleration before the first slowdown', () => {
    const { card, wheel } = setup();
    for (const delta of [20, 24, 32, 48, 80]) wheel(delta);
    expect(card.currentCardIndex()).toBe(1);
    expect(card.dragging()).toBe(false);
  });

  it('counts both rising deltas once after a large flick decays', () => {
    const { card, wheel } = setup();
    for (const delta of [100, 25, 4, 7, 11]) wheel(delta);
    expect(card.dragX()).toBe(-18);
    wheel(2);
    expect(card.currentCardIndex()).toBe(2);
  });

  it.each([
    { tail: [8, 8, 8], burst: [14, 30] },
    { tail: [4, 2, 1], burst: [2, 5, 14] },
    { tail: [4, 2, 1], burst: [12, 12] },
  ])('restarts from a momentum tail of $tail with $burst', ({ tail, burst }) => {
    const { card, wheel } = setup();
    for (const delta of [60, 25, ...tail, ...burst]) wheel(delta);
    expect(card.currentCardIndex()).toBe(2);
  });

  it('accepts separate wheel ticks before the idle timeout', () => {
    const { card, wheel } = setup();
    wheel(60);
    wheel(60, 0, false, 85);
    expect(card.currentCardIndex()).toBe(2);
  });

  it('accepts a lighter flick when the previous one has nearly stopped', () => {
    const { card, wheel } = setup();
    for (const delta of [80, 40, 12, 2, 8, 14]) wheel(delta);
    expect(card.currentCardIndex()).toBe(2);
  });

  it('stays on photo nine after an isolated momentum spike', () => {
    const { fixture, card, wheel } = setup();
    fixture.componentRef.setInput('photos', Array.from({ length: 10 }, (_, i) => ({
      id: String(i), url: `/${i}.jpg`, alt: String(i),
    })));
    fixture.componentRef.setInput('infinite', false);
    wheel(80);
    for (let i = 1; i < 8; i++) {
      wheel(32);
      wheel(8);
      wheel(14, 0, false, 50);
      wheel(30);
      expect(card.currentCardIndex()).toBe(i + 1);
    }
    for (const delta of [18, 8, 14, 12, 10, 8, 4]) wheel(delta);
    expect(card.currentCardIndex()).toBe(8);
    expect(card.dragging()).toBe(false);
  });

  it('advances once during a long uninterrupted swipe with repeated acceleration', () => {
    const { card, wheel } = setup();
    wheel(60);
    for (let i = 0; i < 10; i++) {
      for (const delta of [45, 28, 12, 6, 4, 18, 30]) {
        wheel(delta);
        expect(card.currentCardIndex()).toBe(1);
        expect(card.dragging()).toBe(false);
      }
    }
  });

  it('does not restart on a gap in decaying momentum', () => {
    const { card, wheel } = setup();
    wheel(60);
    wheel(30, 0, false, 80);
    wheel(20);
    expect(card.currentCardIndex()).toBe(1);
  });

  it('wraps previews and swipes in both directions only when infinite is enabled', () => {
    const { fixture, card, wheel } = setup();
    fixture.componentRef.setInput('photos', photos.slice(0, 4));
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
    fixture.componentRef.setInput('photos', photos.slice(0, 2));
    wheel(60);
    expect(card.opacity(0)).toBe(0.3);
    fixture.componentRef.setInput('photos', photos.slice(0, 1));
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

  it('accepts a second burst after a brief pause during momentum', () => {
    const { card, wheel } = setup();
    for (const delta of [60, 45, 28, 12, 6, 7, 4]) wheel(delta);
    expect(card.currentCardIndex()).toBe(1);
    expect(card.dragging()).toBe(false);
    wheel(18, 0, false, 50);
    expect(card.dragX()).toBe(0);
    wheel(19);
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

  it('switches from page momentum to a swipe without waiting for idle', () => {
    const { card, wheel } = setup();
    expect(wheel(0, 60)).toBe(true);
    expect(wheel(3, 25)).toBe(true);
    expect(wheel(12, 2)).toBe(false);
    expect(card.dragX()).toBe(-12);
    expect(wheel(10)).toBe(false);
    expect(card.currentCardIndex()).toBe(1);
  });

  it('releases the first strong vertical event after a swipe and accepts another swipe', () => {
    const { card, wheel } = setup();
    wheel(30);
    expect(wheel(0, 4)).toBe(false);
    expect(wheel(2, 40)).toBe(true);
    expect(wheel(1, 25)).toBe(true);
    expect(wheel(30)).toBe(false);
    expect(card.currentCardIndex()).toBe(2);
  });

  it('cancels a partial drag on vertical intent without carrying distance forward', () => {
    const { card, wheel } = setup();
    wheel(15);
    expect(wheel(0, 5)).toBe(false);
    expect(card.dragX()).toBe(-15);
    expect(wheel(0, 40)).toBe(true);
    expect(card.dragging()).toBe(false);
    wheel(10);
    expect(card.dragX()).toBe(-10);
    expect(card.currentCardIndex()).toBe(0);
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
    fixture.componentRef.setInput('photos', photos.slice(0, 2));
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
