import { computed, Directive, OnDestroy, output, signal } from '@angular/core';

type GestureState =
  'idle' | 'scrolling' | 'wheel' | 'momentum' | 'pending' | 'pointer' | 'committed';

const config = {
  swipeRatio: 0.2,
  directionLockPx: 8,
  pointerHorizontalRatio: 1.5,
  horizontalRatio: 2,
  minimumDelta: 3,
  timeoutMs: 150,
  restartDelayMs: 65,
  restartDelta: 4,
  slowdownRatio: 0.6,
  accelerationRatio: 1.5,
  minimumIncrease: 3,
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
  private lastTime = 0;
  private lastSpeed = 0;
  private peakSpeed = 0;
  private pointerId = -1;
  private startX = 0;
  private startY = 0;
  private thresholdPx = 0;

  protected onWheel(e: WheelEvent) {
    const state = this.state();
    if (e.ctrlKey) return;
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

    // Choose the axis once and keep it through momentum.
    if (state === 'scrolling' || (state === 'idle' && x <= config.horizontalRatio * y)) {
      this.state.set('scrolling');
      return;
    }

    e.preventDefault();
    e.stopPropagation();

    if (x === 0) return;

    const width = (e.currentTarget as HTMLElement).offsetWidth;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? width : 1;
    const dx = -e.deltaX * unit;
    if (state === 'idle' || (state === 'momentum' && this.isNewSwipe(dx, e.timeStamp))) {
      this.thresholdPx = width * config.swipeRatio;
      this.distance.set(0);
      this.state.set('wheel');
      this.peakSpeed = 0;
    }

    this.lastTime = e.timeStamp;
    this.lastSpeed = Math.abs(dx);
    this.peakSpeed = Math.max(this.peakSpeed, this.lastSpeed);
    if (this.state() !== 'wheel') return;

    this.distance.update((distance) => distance + dx);
    if (Math.abs(this.distance()) >= this.thresholdPx) {
      this.state.set('momentum');
      this.swiped.emit(this.distance());
    }
  }

  private isNewSwipe(dx: number, time: number): boolean {
    const speed = Math.abs(dx);
    if (speed < config.restartDelta) return false;
    if (dx * this.distance() < 0 || time - this.lastTime >= config.restartDelayMs) return true;

    // A flick can still be accelerating when it crosses the threshold.
    return (
      this.lastSpeed <= this.peakSpeed * config.slowdownRatio &&
      speed >= this.lastSpeed * config.accelerationRatio &&
      speed - this.lastSpeed >= config.minimumIncrease
    );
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
