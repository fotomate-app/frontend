import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { Auth } from './auth';

describe('Auth email focus', () => {
  it('uses touch focus when tapping the email field', () => {
    const fixture = TestBed.createComponent(Auth);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const input = host.querySelector('input')!;
    input.dispatchEvent(new Event('touchstart', { bubbles: true }));
    input.focus();
    expect(input.classList.contains('cdk-touch-focused')).toBe(true);
  });

  it.each([false, true])('restores keyboard focus after mouse input (Shift: %s)', shiftKey => {
    const fixture = TestBed.createComponent(Auth);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const input = host.querySelector('input')!;

    input.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, buttons: 1, detail: 1 }));
    input.focus();
    expect(input.classList.contains('cdk-mouse-focused')).toBe(true);
    input.blur();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey }));
    input.focus();
    expect(input.classList.contains('cdk-keyboard-focused')).toBe(true);
    expect(input.classList.contains('cdk-mouse-focused')).toBe(false);
  });
});

describe('Auth slideshow', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function setup(desktop = true, reducedMotion = false) {
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia', (query: string) => Object.assign(new EventTarget(), {
      matches: query.includes('prefers-reduced-motion') ? reducedMotion : desktop,
    }));
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    const fixture = TestBed.createComponent(Auth);
    fixture.detectChanges();
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const photos = host.querySelectorAll<HTMLImageElement>('.image-wrapper img');
    const tick = (ms: number) => {
      vi.advanceTimersByTime(ms);
      fixture.detectChanges();
    };
    return { host, photos, tick };
  }

  it('starts at a random photo and keeps the previous image under the next loaded one', () => {
    const { host, photos, tick } = setup();
    const backgrounds = () => Array.from(
      host.querySelectorAll<HTMLImageElement>('.image-wrapper img:is(.current, .previous)'), image => image.src,
    );
    expect(backgrounds()).toEqual([photos[0].src]);
    photos[0].dispatchEvent(new Event('load'));
    photos[2].dispatchEvent(new Event('load'));
    tick(4999);
    expect(host.querySelector('.current')).toBe(photos[0]);
    tick(1);
    expect(host.querySelector('.previous')).toBe(photos[0]);
    expect(backgrounds()).toEqual([photos[0].src, photos[2].src]);
    expect(host.querySelector('.current')).toBe(photos[2]);
    tick(5000);
    expect(host.querySelector('.current')).toBe(photos[0]);
  });

  it('shows each loaded photo once per cycle without repeating at the boundary', () => {
    const { host, photos, tick } = setup();
    photos.forEach(photo => photo.dispatchEvent(new Event('load')));
    const current = () => host.querySelector<HTMLImageElement>('.current')!.src;
    const sequence = [current()];
    for (let i = 1; i < photos.length * 3; i++) {
      vi.mocked(Math.random).mockReturnValue(i < photos.length ? 0 : 0.999);
      tick(5000);
      sequence.push(current());
    }

    for (let i = 0; i < sequence.length; i += photos.length) {
      const cycle = sequence.slice(i, i + photos.length);
      expect(new Set(cycle).size).toBe(photos.length);
      if (i > 0) expect(cycle[0]).not.toBe(sequence[i - 1]);
    }
    expect(sequence.slice(0, photos.length)).not.toEqual(sequence.slice(photos.length, 2 * photos.length));
  });

  it('includes a late photo before repeating an already displayed one', () => {
    const { host, photos, tick } = setup();
    photos[0].dispatchEvent(new Event('load'));
    photos[1].dispatchEvent(new Event('load'));
    tick(5000);
    photos[2].dispatchEvent(new Event('load'));
    tick(5000);
    expect(host.querySelector('.current')).toBe(photos[2]);
  });

  it('starts paused with reduced motion and allows playback', () => {
    const { host, photos, tick } = setup(true, true);
    photos[1].dispatchEvent(new Event('load'));
    tick(5000);
    expect(host.querySelector('.current')).toBe(photos[0]);
    host.querySelector<HTMLButtonElement>('.playback')!.click();
    tick(5000);
    expect(host.querySelector('.current')).toBe(photos[1]);
  });

  it('omits slideshow images on small screens', () => {
    expect(setup(false).photos).toHaveLength(0);
  });
});
