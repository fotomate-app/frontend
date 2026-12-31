import { afterNextRender, Component, ElementRef, input, linkedSignal, output, viewChild } from '@angular/core';

@Component({
  selector: 'bottom-sheet',
  styleUrl: './bottom-sheet.css',
  templateUrl: './bottom-sheet.html',
})
export class BottomSheet {
  readonly title = input<string>();
  readonly ariaLabel = input('Search by image');
  readonly resizable = input(false);
  readonly dismissed = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly minHeight = 30;
  protected readonly height = linkedSignal<boolean, number | null>({
    source: this.resizable,
    computation: () => null,
  });
  private get dragLimit() {
    return this.resizable() ? this.minHeight : this.startHeight;
  }

  private startHeight = 0;
  private previousHeight: number | null = null;
  private pixelsPerSvh = 1;
  private closing = false;
  private pointerId: number | null = null;
  private startY = 0;
  private startTime = 0;
  private dragged = false;

  constructor() {
    afterNextRender(() => this.dialog().nativeElement.showModal());
  }

  protected resizeByKey(event: Event, step: number) {
    if (!this.resizable()) return;
    event.preventDefault();
    if (!this.closing && this.pointerId === null) this.resize(this.measureHeight() + step);
  }

  private measureHeight() {
    const dialog = this.dialog().nativeElement;
    // The resolved 90svh limit uses the small viewport even when browser chrome moves.
    this.pixelsPerSvh = parseFloat(getComputedStyle(dialog).maxHeight) / 90;
    return dialog.offsetHeight / this.pixelsPerSvh;
  }

  private resize(height: number) {
    this.height.set(Math.max(this.minHeight, Math.min(90, height)));
  }

  protected onPointerDown(event: PointerEvent) {
    if (this.closing || this.pointerId !== null || !event.isPrimary || event.button !== 0) return;

    const handle = event.currentTarget as HTMLButtonElement;
    handle.setPointerCapture(event.pointerId);
    this.pointerId = event.pointerId;
    this.previousHeight = this.height();
    this.startHeight = this.measureHeight();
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
    const requested = this.startHeight - delta / this.pixelsPerSvh;
    if (this.resizable()) this.resize(requested);

    // Only pull the sheet away from the bottom after reaching its minimum height.
    const distance = Math.max(0, this.dragLimit - requested) * this.pixelsPerSvh;
    const progress = Math.min(1, distance / (this.dragLimit * this.pixelsPerSvh));

    dialog.classList.add('dragging');
    dialog.style.setProperty('--bottom-sheet-drag-y', distance + 'px');
    dialog.style.setProperty('--bottom-sheet-backdrop-opacity', String(1 - progress));
  }

  protected onPointerUp(event: PointerEvent) {
    if (event.pointerId !== this.pointerId) return;

    const distance = event.clientY - this.startY;
    const duration = Math.max(1, event.timeStamp - this.startTime);
    const velocity = distance / duration;
    const minHeight = this.dragLimit * this.pixelsPerSvh;
    const pull = distance - (this.startHeight - this.dragLimit) * this.pixelsPerSvh;

    if (this.dragged && (pull > minHeight * 0.3 || velocity > 0.6)) {
      void this.dismiss();
    } else {
      this.resetDrag();
    }
  }

  protected onPointerCancel(event: PointerEvent) {
    if (event.pointerId !== this.pointerId) return;
    this.height.set(this.previousHeight);
    this.resetDrag();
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
    dialog.style.removeProperty('--bottom-sheet-drag-y');
    dialog.style.removeProperty('--bottom-sheet-backdrop-opacity');
  }

  protected onCancel(event: Event): void {
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    void this.dismiss();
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
