import { computed, Directive, OnDestroy, output, signal } from '@angular/core';

import type { WheelSample } from './wheel-trace';

type GestureState =
  'idle' | 'scrolling' | 'wheel' | 'momentum' | 'pending' | 'pointer' | 'committed';

const config = {
  swipeRatio: 0.2,
  directionLockPx: 8,
  pointerHorizontalRatio: 1.5,
  horizontalRatio: 2,
  minimumDelta: 3,
  timeoutMs: 150,
  restartGapMs: 40,
  restartDelta: 4,
  quietDelta: 8,
  interruptedTailMs: 32,
  axisRiseRatio: 1.5,
} as const;

@Directive({
  selector: '[appSwipe]',
  host: {
    '(wheel)': 'onWheel($event)',
    '(touchmove)': 'onTouchMove($event)',
    '(pointerdown)': 'onDown($event)',
    '(pointermove)': 'onMove($event)',
    '(pointerup)': 'onUp($event)',
    '(pointercancel)': 'cancel($event)',
    '(lostpointercapture)': 'cancel($event)',
  },
})
export class SwipeDirective implements OnDestroy {
  readonly swiped = output<number>();
  wheelEnabled = () => true;

  private readonly state = signal<GestureState>('idle');
  private readonly distance = signal(0);
  private readonly horizontalPointer = computed(
    () => this.state() === 'pointer' || this.state() === 'committed',
  );
  readonly dragging = computed(() => ['pending', 'pointer', 'wheel'].includes(this.state()));
  readonly dragX = computed(() => (this.dragging() ? this.distance() : 0));

  private timer?: ReturnType<typeof setTimeout>;
  private readonly wheelHistory: { speed: number; time: number; pausedDrop: boolean }[] = [];
  private lastWheel = { x: 0, y: 0, time: 0 };
  private pointerId = -1;
  private startX = 0;
  private startY = 0;
  private thresholdPx = 0;

  traceWheel?: (sample: WheelSample) => void;

  protected onWheel(e: WheelEvent) {
    if (!this.traceWheel || e.ctrlKey || this.horizontalPointer() || this.state() === 'pending') {
      this.handleWheel(e);
      return;
    }
    const before = this.state();
    const restart = this.handleWheel(e);
    const state = this.state();
    this.traceWheel({
      time: e.timeStamp,
      deltaX: e.deltaX,
      deltaY: e.deltaY,
      mode: e.deltaMode,
      before,
      state,
      restart,
      distance: this.distance(),
      threshold: this.thresholdPx,
      committed: state === 'momentum' && (before !== 'momentum' || !!restart),
    });
  }

  private handleWheel(e: WheelEvent) {
    let restart: string | undefined;
    const state = this.state();
    if (e.ctrlKey || (window.visualViewport?.scale ?? 1) > 1) return;
    if (this.horizontalPointer()) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (state === 'pending' || !this.wheelEnabled()) return;

    const x = Math.abs(e.deltaX);
    const y = Math.abs(e.deltaY);
    if (state === 'idle' && e.deltaMode === 0 && Math.max(x, y) < config.minimumDelta) return;

    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.state.set('idle'), config.timeoutMs);

    // A fresh burst on the other axis can arrive before inertia goes idle.
    const previous = this.lastWheel;
    this.lastWheel = { x, y, time: e.timeStamp };
    const scrolling = state === 'scrolling';
    const cross = scrolling ? x : y;
    const along = scrolling ? y : x;
    const previousCross = scrolling ? previous.x : previous.y;
    const previousAlong = scrolling ? previous.y : previous.x;
    const switchAxis =
      state !== 'idle' &&
      cross > config.horizontalRatio * along &&
      (e.deltaMode !== 0 || cross >= config.directionLockPx) &&
      (e.timeStamp - previous.time >= config.interruptedTailMs ||
        cross > previousCross * config.axisRiseRatio ||
        (previousCross > config.horizontalRatio * previousAlong && cross > previousCross));

    const vertical =
      state === 'idle' ? x <= config.horizontalRatio * y : switchAxis ? !scrolling : scrolling;
    if (vertical) {
      this.state.set('scrolling');
      if (switchAxis) {
        this.distance.set(0);
        this.wheelHistory.length = 0;
        return 'vertical';
      }
      return;
    }

    e.preventDefault();
    e.stopPropagation();

    if (x === 0) return;

    const width = (e.currentTarget as HTMLElement).offsetWidth;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? width : 1;
    const dx = -e.deltaX * unit;
    const speed = Math.abs(dx);
    const last = this.wheelHistory.at(-1);
    if (state === 'idle' || scrolling) {
      if (scrolling) restart = 'horizontal';
      this.startWheel(width);
    } else if (state === 'momentum') {
      if (dx * this.distance() < 0) {
        if (speed < config.restartDelta) return;
        restart = 'reversal';
        this.startWheel(width);
      } else if (
        last &&
        e.timeStamp - last.time >= config.restartGapMs &&
        speed >= this.thresholdPx &&
        speed >= last.speed
      ) {
        // A separate wheel tick can cross the threshold in a single event.
        restart = 'large tick';
        this.startWheel(width);
      } else {
        const initialSpeed = this.restartSpeed(speed);
        // Include the first rising event once the second confirms the gesture.
        if (initialSpeed) {
          restart = 'acceleration';
          this.startWheel(width, Math.sign(dx) * initialSpeed);
        }
      }
    }

    // Keep the slowdown visible through repeated identical momentum deltas.
    if (this.state() === 'momentum' && last?.speed === speed) {
      last.time = e.timeStamp;
    } else {
      // A new flick can interrupt a decaying tail with one or two small samples.
      const previous = this.wheelHistory.at(-2);
      const pausedDrop =
        !!previous &&
        !!last &&
        previous.speed > last.speed &&
        e.timeStamp - last.time >= config.interruptedTailMs &&
        speed < last.speed / 2;
      this.wheelHistory.push({ speed, time: e.timeStamp, pausedDrop });
      if (this.wheelHistory.length > 3) this.wheelHistory.shift();
    }
    if (this.state() !== 'wheel') return;

    this.distance.update((distance) => distance + dx);
    if (Math.abs(this.distance()) >= this.thresholdPx) {
      this.state.set('momentum');
      this.swiped.emit(this.distance());
    }
    return restart;
  }

  private startWheel(width: number, initialDistance = 0) {
    this.thresholdPx = width * config.swipeRatio;
    this.distance.set(initialDistance);
    this.state.set('wheel');
    this.wheelHistory.length = 0;
  }

  private restartSpeed(speed: number): number {
    const [before, low, first] = this.wheelHistory;
    if (!first || before.speed <= low.speed || speed < first.speed) return 0;

    const rise = first.speed - low.speed;
    if (rise <= 0 || speed - low.speed < config.minimumDelta) return 0;

    // A rebound during a powerful flick can look like another acceleration.
    // Require a pause or a quiet tail before rearming in the same direction.
    const paused =
      low.pausedDrop || before.pausedDrop || first.time - low.time >= config.restartGapMs;
    if (!paused && low.speed > config.quietDelta) return 0;

    const sustained = paused || low.speed <= config.minimumDelta || speed - first.speed >= rise;
    return sustained ? first.speed : 0;
  }

  protected onTouchMove(e: TouchEvent) {
    // Pointer capture alone does not prevent native touch scrolling.
    if (!this.horizontalPointer() || e.touches.length !== 1) return;
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
  }

  protected onDown(e: PointerEvent) {
    if (this.dragging() || this.state() === 'committed' || e.button !== 0) return;
    const host = e.currentTarget as HTMLElement;
    this.thresholdPx = host.offsetWidth * config.swipeRatio;
    host.setPointerCapture(e.pointerId);
    clearTimeout(this.timer);
    this.pointerId = e.pointerId;
    this.startX = e.clientX;
    this.startY = e.clientY;
    this.distance.set(0);
    this.state.set('pending');
  }

  private ownsPointer(e: PointerEvent) {
    return (
      e.pointerId === this.pointerId && (this.state() === 'pending' || this.horizontalPointer())
    );
  }

  protected onMove(e: PointerEvent) {
    if (!this.ownsPointer(e) || this.state() === 'committed') return;
    const dx = e.clientX - this.startX;
    const x = Math.abs(dx);
    if (this.state() === 'pending') {
      const y = Math.abs(e.clientY - this.startY);
      if (y >= config.directionLockPx && y >= x) {
        this.cancel(e);
        return;
      }
      if (
        x >= Math.min(config.directionLockPx, this.thresholdPx) &&
        x > y * config.pointerHorizontalRatio
      ) {
        this.state.set('pointer');
      }
    }

    if (this.state() === 'pointer' && x >= this.thresholdPx) {
      // Reset the visual drag but retain the axis until release.
      this.state.set('committed');
      this.swiped.emit(dx);
    } else {
      this.distance.set(dx);
    }
  }

  protected onUp(e: PointerEvent) {
    // Short flicks may reach the threshold only on release.
    this.onMove(e);
    this.cancel(e);
  }

  protected cancel(e: PointerEvent) {
    if (this.ownsPointer(e)) this.state.set('idle');
  }

  ngOnDestroy() {
    clearTimeout(this.timer);
  }
}
