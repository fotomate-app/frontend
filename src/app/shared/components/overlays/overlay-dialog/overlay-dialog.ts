import { Component, DestroyRef, ElementRef, inject, input, output, viewChild } from '@angular/core';
import { preventScrollChaining } from '../../../utils/prevent-scroll-chaining';

@Component({
  selector: 'overlay-dialog',
  styleUrl: './overlay-dialog.css',
  template: `
    <dialog #dialog [class.centered]="layout() === 'centered'"
            [attr.aria-label]="ariaLabel()" data-lenis-prevent (close)="onClose()">
      <ng-content />
    </dialog>
  `,
})
export class OverlayDialog {
  readonly layout = input<'fullscreen' | 'centered'>('fullscreen');
  readonly ariaLabel = input.required<string>();
  /** Fires synchronously so consumers can focus controls during the opening gesture. */
  readonly opened = output<AbortSignal>();
  readonly closed = output<void>();

  private readonly dialogRef = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private dialogEvents?: AbortController;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.dialogEvents?.abort());
  }

  close(): void {
    this.dialogRef().nativeElement.close();
  }

  isOpen(): boolean {
    return this.dialogRef().nativeElement.open;
  }

  open(): void {
    const dialog = this.dialogRef().nativeElement;
    if (dialog.open) return;

    dialog.showModal();
    this.dialogEvents?.abort();
    this.dialogEvents = new AbortController();
    const { signal } = this.dialogEvents;
    preventScrollChaining(dialog, signal);

    this.opened.emit(signal);

    const viewport = window.visualViewport;
    if (!viewport) return;

    const resize = () => {
      dialog.style.setProperty('--visual-viewport-height', `${viewport.height}px`);
      dialog.style.setProperty('--visual-viewport-top', `${viewport.offsetTop}px`);
      dialog.style.top = `${viewport.offsetTop}px`;
    };
    viewport.addEventListener('resize', resize, { signal });
    viewport.addEventListener('scroll', resize, { signal });
    resize();
  }

  protected onClose(): void {
    const dialog = this.dialogRef().nativeElement;
    if (dialog.open) return;
    this.dialogEvents?.abort();
    dialog.style.removeProperty('--visual-viewport-height');
    dialog.style.removeProperty('--visual-viewport-top');
    dialog.style.removeProperty('top');
    dialog.scrollTop = 0;
    this.closed.emit();
  }
}
