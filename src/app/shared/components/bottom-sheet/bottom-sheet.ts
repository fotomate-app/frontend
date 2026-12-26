import { afterNextRender, Component, ElementRef, output, viewChild } from '@angular/core';

@Component({
  selector: 'bottom-sheet',
  styleUrl: './bottom-sheet.css',
  templateUrl: './bottom-sheet.html',
})
export class BottomSheet {
  readonly dismissed = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private closing = false;
  private pointerId: number | null = null;
  private startY = 0;
  private startTime = 0;
  private dragged = false;

  constructor() {
    afterNextRender(() => this.dialog().nativeElement.showModal());
  }

  protected onPointerDown(event: PointerEvent) {
    if (this.closing || this.pointerId !== null || !event.isPrimary || event.button !== 0) return;

    const handle = event.currentTarget as HTMLButtonElement;
    handle.setPointerCapture(event.pointerId);
    this.pointerId = event.pointerId;
    this.startY = event.clientY;
    this.startTime = event.timeStamp;
    this.dragged = false;
  }

  protected onPointerMove(event: PointerEvent) {
    if (event.pointerId !== this.pointerId) return;

    const delta = event.clientY - this.startY;
    if (!this.dragged && Math.abs(delta) < 6) return;

    this.dragged = true;
    const dialog = this.dialog().nativeElement;
    const distance = Math.max(0, delta);
    const progress = Math.min(1, distance / dialog.offsetHeight);

    dialog.classList.add('dragging');
    dialog.style.setProperty('--drag-y', distance + 'px');
    dialog.style.setProperty('--backdrop-opacity', String(1 - progress));
  }

  protected onPointerUp(event: PointerEvent) {
    if (event.pointerId !== this.pointerId) return;

    const distance = event.clientY - this.startY;
    const duration = Math.max(1, event.timeStamp - this.startTime);
    const velocity = distance / duration;
    const height = this.dialog().nativeElement.offsetHeight;

    if (this.dragged && (distance > height * 0.3 || velocity > 0.6)) {
      void this.dismiss();
    } else {
      this.resetDrag();
    }
  }

  protected onPointerCancel(event: PointerEvent) {
    if (event.pointerId === this.pointerId) this.resetDrag();
  }

  protected onHandleClick(event: MouseEvent) {
    // keyboard activation always has detail 0 -- mdn docs
    if (!this.dragged || event.detail === 0) void this.dismiss();
  }

  protected onBackdropPointerDown(event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0) return;
    const dialog = this.dialog().nativeElement;
    if (event.target === dialog && event.clientY < dialog.getBoundingClientRect().top) {
      void this.dismiss();
    }
  }

  private resetDrag() {
    this.pointerId = null;
    const dialog = this.dialog().nativeElement;
    dialog.classList.remove('dragging');
    dialog.style.removeProperty('--drag-y');
    dialog.style.removeProperty('--backdrop-opacity');
  }

  async dismiss() {
    const dialog = this.dialog().nativeElement;
    if (this.closing || !dialog.open) return;

    this.closing = true;
    this.resetDrag();
    dialog.classList.add('closing');


    await Promise.allSettled(dialog.getAnimations().map(animation => animation.finished));
    if (!dialog.isConnected) return;

    dialog.close();
    this.dismissed.emit();
  }
}
