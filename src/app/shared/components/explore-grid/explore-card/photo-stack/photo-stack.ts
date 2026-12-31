import { WheelTrace } from '../../../../directives/wheel-trace';
import { NgOptimizedImage } from '@angular/common';
import { Component, computed, effect, inject, input, model } from '@angular/core';

import { SwipeDirective } from '../../../../directives/swipe.directive';
import { PhotoPreview } from '../../../../../webservices/photographer-service';

@Component({
  hostDirectives: [SwipeDirective],
  imports: [NgOptimizedImage],
  selector: 'photo-stack',
  host: {
    '[class.no-transitions]': 'trace?.animationsDisabled()',
    '[class.swiping]': 'dragX() !== 0',
  },
  styleUrl: './photo-stack.css',
  templateUrl: './photo-stack.html',
})
export class PhotoStack {
  photos = input<PhotoPreview[]>([])
  infinite = input(true);
  showPrevious = input(true);
  currentCardIndex = model<number>(0);

  protected clampedIndex = computed(() => {
    const max = Math.max(this.photos().length - 1, 0);
    return Math.min(Math.max(this.currentCardIndex(), 0), max);
  });

  private readonly swipe = inject(SwipeDirective);
  readonly dragging = this.swipe.dragging;
  readonly dragX = computed(() => {
    const dx = this.swipe.dragX();
    const atEdge = (dx > 0 && !this.hasPrev()) || (dx < 0 && !this.hasNext());
    return atEdge ? dx * 0.3 : dx;
  });

  private readonly sideX = 26;
  private readonly sideY = 1.2;
  private readonly sideRot = 15;
  private readonly sideScale = 0.9;
  private readonly sideOpacity = 0.3;
  protected readonly renderWindow = 2;
  private readonly dragTilt = 0.04;

  private readonly looping = computed(() => this.infinite() && this.photos().length > 1);
  hasPrev = computed(() => this.looping() || this.clampedIndex() > 0);
  hasNext = computed(() => this.looping() || this.clampedIndex() < this.photos().length - 1);

  protected cardOffset(i: number): number {
    const offset = i - this.clampedIndex();
    if (!this.looping()) return offset;

    // Use the nearest side, preferring the next preview for a two-photo loop.
    const count = this.photos().length;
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

  protected readonly trace = inject(WheelTrace, { optional: true });

  constructor() {
    const trace = this.trace;
    if (trace) {
      effect(() => {
        this.swipe.traceWheel = trace.enabled()
          ? sample => trace.record(this, this.clampedIndex(), sample)
          : undefined;
      });
    }
    this.swipe.wheelEnabled = () => this.photos().length > 1;
    this.swipe.swiped.subscribe((dx) => this.applySwipe(dx));
  }

  private applySwipe(dx: number) {
    const index = this.clampedIndex();
    const last = this.photos().length - 1;
    if (dx < 0 && this.hasNext()) {
      this.currentCardIndex.set(index === last ? 0 : index + 1);
    } else if (dx > 0 && this.hasPrev()) {
      this.currentCardIndex.set(index === 0 ? last : index - 1);
    }
  }
}
