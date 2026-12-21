import { NgOptimizedImage } from '@angular/common';
import { Component, computed, input, OnDestroy, model, signal } from '@angular/core';

@Component({
  imports: [NgOptimizedImage],
  selector: 'photo-stack',
  styleUrl: './photo-stack.css',
  templateUrl: './photo-stack.html',
})
export class PhotoStack implements OnDestroy {
  photoURLs = input<string[]>([]);
  infinite = input(true);
  showPrevious = input(true);
  currentCardIndex = model<number>(0);

  protected clampedIndex = computed(() => {
    const max = Math.max(this.photoURLs().length - 1, 0);
    return Math.min(Math.max(this.currentCardIndex(), 0), max);
  });

  private readonly activePointer = signal<number | null>(null);
  private readonly wheelDragging = signal(false);
  readonly dragging = computed(() => this.activePointer() !== null || this.wheelDragging());
  dragX = signal<number>(0);

  private wheelTimer?: ReturnType<typeof setTimeout>;
  private wheelDistance = 0;
  private lastWheelTime = 0;
  private lastWheelSpeed = 0;
  private peakWheelSpeed = 0;

  private startX = 0;
  private threshold = 0;

  private readonly sideX = 26;
  private readonly sideY = 1.2;
  private readonly sideRot = 15;
  private readonly sideScale = 0.9;
  private readonly sideOpacity = 0.3;
  protected readonly renderWindow = 2;
  private readonly dragTilt = 0.04;

  private readonly looping = computed(() => this.infinite() && this.photoURLs().length > 1);
  hasPrev = computed(() => this.looping() || this.clampedIndex() > 0);
  hasNext = computed(() => this.looping() || this.clampedIndex() < this.photoURLs().length - 1);

  private cardOffset(i: number): number {
    const offset = i - this.clampedIndex();
    if (!this.looping()) return offset;

    // Use the nearest side, preferring the next preview for a two-photo loop.
    const count = this.photoURLs().length;
    if (offset <= -count / 2) return offset + count;
    if (offset > count / 2) return offset - count;
    return offset;
  }

  isRendered(i: number): boolean {
    return Math.abs(this.cardOffset(i)) <= this.renderWindow;
  }

  transform(i: number): string {
    const offset = this.cardOffset(i);

    if (offset === 0) {
      const x = this.dragX();
      return `translateX(${x}px) rotate(${x * this.dragTilt}deg)`;
    }

    const side = offset < 0 ? -1 : 1;
    return (
      `translate(${side * this.sideX}%, ${this.sideY}%) ` +
      `rotate(${side * this.sideRot}deg) ` +
      `scale(${this.sideScale})`
    );
  }

  opacity(i: number): number {
    const offset = this.cardOffset(i);
    if (offset === 0) return 1;
    if (offset < 0 && !this.showPrevious()) return 0;
    return Math.abs(offset) === 1 ? this.sideOpacity : 0;
  }

  zIndex(i: number): number {
    return 10 - Math.abs(this.cardOffset(i));
  }

  onWheel(e: WheelEvent) {
    if (
      this.activePointer() !== null ||
      this.photoURLs().length < 2 ||
      e.ctrlKey ||
      Math.abs(e.deltaX) <= Math.abs(e.deltaY)
    )
      return;

    e.preventDefault();
    e.stopPropagation();

    const width = (e.currentTarget as HTMLElement).offsetWidth;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? width : 1;
    const dx = -e.deltaX * unit;
    const speed = Math.abs(dx);
    const restart = !this.wheelDragging() && this.isNewSwipe(dx, e.timeStamp);
    this.lastWheelTime = e.timeStamp;
    this.lastWheelSpeed = speed;

    if (this.wheelTimer === undefined || restart) {
      this.peakWheelSpeed = 0;
      this.threshold = width * 0.25;
      this.wheelDistance = 0;
      this.wheelDragging.set(true);
    }

    this.peakWheelSpeed = Math.max(this.peakWheelSpeed, speed);
    clearTimeout(this.wheelTimer);
    this.wheelTimer = setTimeout(() => {
      this.wheelTimer = undefined;
      this.endWheelDrag();
    }, 150);
    if (!this.wheelDragging()) return;

    this.wheelDistance += dx;
    if (Math.abs(this.wheelDistance) > this.threshold) {
      this.endWheelDrag();
      this.applySwipe(this.wheelDistance);
    } else {
      this.updateDrag(this.wheelDistance);
    }
  }

  private isNewSwipe(dx: number, time: number): boolean {
    const speed = Math.abs(dx);
    if (speed < 4) return false;
    if (dx * this.wheelDistance < 0 || time - this.lastWheelTime >= 65) return true;

    // A flick can still be accelerating when it crosses the card threshold.
    // Wait for a clear slowdown before accepting another burst in that direction.
    return (
      this.lastWheelSpeed <= this.peakWheelSpeed * 0.6 &&
      speed >= this.lastWheelSpeed * 1.5 &&
      speed - this.lastWheelSpeed >= 3
    );
  }

  private endWheelDrag() {
    if (!this.wheelDragging()) return;
    this.wheelDragging.set(false);
    this.dragX.set(0);
  }

  ngOnDestroy() {
    clearTimeout(this.wheelTimer);
  }

  onDown(e: PointerEvent) {
    if (this.dragging() || e.button !== 0) return;
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    this.threshold = el.offsetWidth * 0.25;
    this.startX = e.clientX;
    this.activePointer.set(e.pointerId);
  }

  onMove(e: PointerEvent) {
    if (e.pointerId !== this.activePointer()) return;
    this.updateDrag(e.clientX - this.startX);
  }

  private updateDrag(dx: number) {
    if ((dx > 0 && !this.hasPrev()) || (dx < 0 && !this.hasNext())) dx *= 0.3;
    this.dragX.set(dx);
  }

  onUp(e: PointerEvent) {
    this.finishDrag(e, e.clientX - this.startX);
  }

  private finishDrag(e: PointerEvent, dx: number) {
    if (e.pointerId !== this.activePointer()) return;
    this.resetDrag(e);
    this.applySwipe(dx);
  }

  private applySwipe(dx: number) {
    if (Math.abs(dx) <= this.threshold) return;
    const index = this.clampedIndex();
    const last = this.photoURLs().length - 1;
    if (dx < 0 && this.hasNext()) {
      this.currentCardIndex.set(index === last ? 0 : index + 1);
    } else if (dx > 0 && this.hasPrev()) {
      this.currentCardIndex.set(index === 0 ? last : index - 1);
    }
  }

  resetDrag(e: PointerEvent) {
    if (e.pointerId !== this.activePointer()) return;
    this.activePointer.set(null);
    this.dragX.set(0);
  }

  onLostCapture(e: PointerEvent) {
    if (e.buttons === 0) this.finishDrag(e, this.dragX());
    else this.resetDrag(e);
  }
}
