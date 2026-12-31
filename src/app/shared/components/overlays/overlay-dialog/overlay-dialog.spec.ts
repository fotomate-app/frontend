import { Component, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { OverlayDialog } from './overlay-dialog';

@Component({
  imports: [OverlayDialog],
  template: `
    <overlay-dialog #overlay ariaLabel="Filters">
      <button type="button" (click)="overlay.close()">Done</button>
    </overlay-dialog>
  `,
})
class Filters {
  readonly overlay = viewChild.required(OverlayDialog);
}

it('projects controls into a named modal and cleans up each opening', () => {
  const fixture = TestBed.createComponent(Filters);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const dialog = host.querySelector('dialog')!;
  const overlay = fixture.componentInstance.overlay();
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => {
    dialog.open = false;
    dialog.dispatchEvent(new Event('close'));
  };
  const sessions: AbortSignal[] = [];
  overlay.opened.subscribe(signal => sessions.push(signal));
  const closed = vi.fn();
  overlay.closed.subscribe(closed);

  overlay.open();
  overlay.open();
  expect(sessions).toHaveLength(1);
  expect(dialog.getAttribute('aria-label')).toBe('Filters');
  expect(dialog.hasAttribute('data-lenis-prevent')).toBe(true);
  dialog.querySelector('button')!.click();
  expect(overlay.isOpen()).toBe(false);
  expect(sessions[0].aborted).toBe(true);
  expect(closed).toHaveBeenCalledOnce();

  overlay.open();
  expect(sessions[1].aborted).toBe(false);
  fixture.destroy();
  expect(sessions[1].aborted).toBe(true);
});

it('defaults to fullscreen and supports switching to a centered dialog', () => {
  const fixture = TestBed.createComponent(OverlayDialog);
  fixture.componentRef.setInput('ariaLabel', 'Filters');
  fixture.detectChanges();
  const dialog = (fixture.nativeElement as HTMLElement).querySelector('dialog')!;
  expect(dialog.classList.contains('centered')).toBe(false);

  fixture.componentRef.setInput('layout', 'centered');
  fixture.detectChanges();
  expect(dialog.classList.contains('centered')).toBe(true);
});
