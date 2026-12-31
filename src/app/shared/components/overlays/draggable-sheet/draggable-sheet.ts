import { afterRenderEffect, Component, computed, effect, ElementRef, input, output, viewChild } from '@angular/core';

export type SheetSide = 'top' | 'right' | 'bottom' | 'left';

interface Drag {
  id: number;
  opening: boolean;
  start: number;
  cross: number;
  time: number;
  extent: number;
}

@Component({
  selector: 'draggable-sheet',
  templateUrl: './draggable-sheet.html',
  styleUrl: './draggable-sheet.css',
  host: {
    '[attr.data-side]': 'side()',
    '[class.horizontal]': 'horizontal()',
    '(pointermove)': 'move($event)',
    '(pointerup)': 'finish($event)',
    '(pointercancel)': 'finish($event, true)',
    '(lostpointercapture)': 'lostCapture($event)',
  },
})
export class DraggableSheet {
  readonly trigger = input.required<HTMLElement>();
  readonly side = input.required<SheetSide>();
  readonly ariaLabel = input.required<string>();
  /** CSS width for lateral sheets, height for vertical sheets. */
  readonly size = input<string>();
  /** Controls the decorative handle on left and right sheets only. */
  readonly showHandle = input(true);
  /** Width of the reserved screen edge in CSS pixels. Set to zero to disable. */
  readonly edgeSize = input(20);
  readonly dismissed = output<void>();

  protected readonly horizontal = computed(() => this.side() === 'left' || this.side() === 'right');
  private readonly edgeRef = viewChild.required<ElementRef<HTMLDivElement>>('edge');
  private readonly dialogRef = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private get dialog() { return this.dialogRef().nativeElement; }
  private readonly overlayRef = viewChild.required<ElementRef<HTMLDivElement>>('overlay');
  private get overlay() { return this.overlayRef().nativeElement; }
  private drag?: Drag;

  constructor() {
    afterRenderEffect((cleanup) => {
      if (this.side() !== 'right') return;
      const edge = this.edgeRef().nativeElement;
      const onTouchMove = (event: TouchEvent) => {
        const drag = this.drag;
        if (!drag?.opening || !event.cancelable || event.touches.length !== 1) return;

        // Claim the first leftward swipe before native scrolling can cancel the pointer.
        // Once the sheet follows the finger, keep tracking it even if the gesture curves.
        const touch = event.touches[0];
        if (drag.extent || drag.start - touch.clientX > Math.abs(touch.clientY - drag.cross)) {
          event.preventDefault();
        }
      };
      edge.addEventListener('touchmove', onTouchMove, { passive: false });
      cleanup(() => edge.removeEventListener('touchmove', onTouchMove));
    });

    effect((cleanup) => {
      const trigger = this.trigger();
      const open = () => this.open();
      trigger.addEventListener('click', open);
      cleanup(() => trigger.removeEventListener('click', open));
    });
  }

  open(): void {
    if (this.dialog.open) return;
    // Enter the top layer first so the modal stays above the visual backdrop.
    this.overlay.showPopover();
    this.dialog.showModal();
  }

  async close(): Promise<void> {
    const dialog = this.dialog;
    if (!dialog.open || dialog.classList.contains('closing')) return;
    this.drag = undefined;
    dialog.classList.add('closing');
    this.clearOffset();
    const animations = [...dialog.getAnimations(), ...this.overlay.getAnimations()];
    await Promise.allSettled(animations.map(animation => animation.finished));
    if (dialog.isConnected) {
      this.overlay.hidePopover();
      dialog.close();
    }
    dialog.classList.remove('closing');
  }

  protected onClose(): void {
    if (this.dialog.open) return;
    if (this.overlay.matches(':popover-open')) this.overlay.hidePopover();
    this.drag = undefined;
    this.clearOffset();
    this.dismissed.emit();
  }

  protected start(event: PointerEvent, opening: boolean): void {
    if (!event.isPrimary || event.button !== 0 || this.drag || this.dialog.classList.contains('closing')) return;
    if (opening) {
      if (!this.trigger().isConnected || this.trigger().matches(':disabled')) return;
    } else {
      const rect = this.dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) {
        void this.close();
        return;
      }
      if (!this.horizontal() && !(event.target as Element).closest('.handle')) return;
    }

    this.drag = {
      id: event.pointerId,
      opening,
      start: this.axis(event),
      cross: this.horizontal() ? event.clientY : event.clientX,
      time: event.timeStamp,
      extent: 0,
    };
    if (opening) (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  private axis(event: PointerEvent): number {
    const direction = this.side() === 'right' || this.side() === 'bottom' ? 1 : -1;
    return direction * (this.horizontal() ? event.clientX : event.clientY);
  }

  private distance(event: PointerEvent, drag: Drag): number {
    return (this.axis(event) - drag.start) * (drag.opening ? -1 : 1);
  }

  protected move(event: PointerEvent): void {
    const drag = this.drag;
    if (!drag || drag.id !== event.pointerId) return;
    const distance = this.distance(event, drag);
    const dialog = this.dialog;
    if (!drag.extent) {
      const cross = (this.horizontal() ? event.clientY : event.clientX) - drag.cross;
      if (Math.max(Math.abs(distance), Math.abs(cross)) < 6) return;
      if (distance <= Math.abs(cross)) {
        this.drag = undefined;
        return;
      }
      if (drag.opening) this.open();
      dialog.setPointerCapture(event.pointerId);
      dialog.classList.add('dragging');
      drag.extent = this.horizontal() ? dialog.offsetWidth : dialog.offsetHeight;
    }
    const progress = Math.min(1, Math.max(0, distance / drag.extent));
    const offset = drag.opening ? 1 - progress : progress;
    dialog.style.setProperty('--offset', offset * 100 + '%');
    this.overlay.style.setProperty('--opacity', String(1 - offset));
  }

  protected lostCapture(event: PointerEvent): void {
    // capture moves from the edge (or a touched child) to the modal during a drag
    if (!this.dialog.hasPointerCapture(event.pointerId)) this.finish(event, true);
  }

  protected finish(event: PointerEvent, cancelled = false): void {
    const drag = this.drag;
    if (!drag || drag.id !== event.pointerId) return;
    this.drag = undefined;
    if (!drag.extent) return;
    const distance = this.distance(event, drag);
    const speed = distance / Math.max(1, event.timeStamp - drag.time);
    const commit = !cancelled && (distance > drag.extent * 0.3 || speed > 0.6);
    if (commit === drag.opening) this.clearOffset();
    else void this.close();
  }

  private clearOffset(): void {
    this.dialog.classList.remove('dragging');
    this.dialog.style.removeProperty('--offset');
    this.overlay.style.removeProperty('--opacity');
  }
}
