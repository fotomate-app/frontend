import { NgOptimizedImage } from '@angular/common';
import { Component, computed, input, model, signal } from '@angular/core';

@Component({
  imports: [NgOptimizedImage],
  selector: 'photo-stack',
  styleUrl: './photo-stack.css',
  templateUrl: './photo-stack.html',
})
export class PhotoStack {
  photoURLs = input<string[]>([]);
  showPrevious = input(true);
  currentCardIndex = model<number>(0);

  protected clampedIndex = computed(() => {
    const max = Math.max(this.photoURLs().length - 1, 0);
    return Math.min(Math.max(this.currentCardIndex(), 0), max);
  });

  private readonly activePointer = signal<number | null>(null);
  readonly dragging = computed<boolean>(() => this.activePointer() !== null);
  dragX = signal<number>(0);

  private readonly SIDE_X = 26;
  private readonly SIDE_Y = 1.2;
  private readonly SIDE_ROT = 15;
  private readonly SIDE_SCALE = 0.9;
  private readonly SIDE_OPACITY = 0.3;
  protected readonly RENDER_WINDOW = 2;
  private readonly DRAG_TILT = 0.04;

  private startX = 0;
  private threshold = 0;

  hasPrev = computed(() => this.clampedIndex() > 0);
  hasNext = computed(() => this.clampedIndex() < this.photoURLs().length - 1);

  isRendered(i: number): boolean {
    return Math.abs(i - this.clampedIndex()) <= this.RENDER_WINDOW;
  }

  transform(i: number): string {
    const offset = i - this.clampedIndex();

    if (offset === 0) {
      const x = this.dragX();
      return `translateX(${x}px) rotate(${x * this.DRAG_TILT}deg)`;
    }

    const side = offset < 0 ? -1 : 1;
    return (
      `translate(${side * this.SIDE_X}%, ${this.SIDE_Y}%) ` +
      `rotate(${side * this.SIDE_ROT}deg) ` +
      `scale(${this.SIDE_SCALE})`
    );
  }

  opacity(i: number): number {
    const offset = i - this.clampedIndex();
    if (offset === 0) return 1;
    if (offset < 0 && !this.showPrevious()) return 0;
    return Math.abs(offset) === 1 ? this.SIDE_OPACITY : 0;
  }

  zIndex(i: number): number {
    return 10 - Math.abs(i - this.clampedIndex());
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
    let dx = e.clientX - this.startX;
    if ((dx > 0 && !this.hasPrev()) || (dx < 0 && !this.hasNext())) dx *= 0.3;
    this.dragX.set(dx);
  }

  onUp(e: PointerEvent) {
    this.finishDrag(e, e.clientX - this.startX);
  }

  private finishDrag(e: PointerEvent, dx: number) {
    if (e.pointerId !== this.activePointer()) return;
    this.resetDrag(e);

    if (dx < -this.threshold && this.hasNext()) this.currentCardIndex.set(this.clampedIndex() + 1);
    else if (dx > this.threshold && this.hasPrev())
      this.currentCardIndex.set(this.clampedIndex() - 1);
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
