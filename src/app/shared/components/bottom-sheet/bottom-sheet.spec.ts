import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { BottomSheet } from './bottom-sheet';

function setup() {
  const fixture = TestBed.createComponent(BottomSheet);
  const host: HTMLElement = fixture.nativeElement;
  const dialog = host.querySelector('dialog')!;
  const handle = host.querySelector('button')!;
  dialog.showModal = () => { dialog.open = true; };
  handle.setPointerCapture = vi.fn();
  fixture.detectChanges();
  expect(dialog.style.height).toBe('');
  dialog.style.maxHeight = '900px';
  Object.defineProperty(dialog, 'offsetHeight', {
    get: () => dialog.style.height ? parseFloat(dialog.style.height) * 10 : 600,
  });

  function pointer(type: string, y: number, time: number) {
    const event = new MouseEvent(type, { clientY: y });
    Object.defineProperties(event, {
      pointerId: { value: 1 }, isPrimary: { value: true }, timeStamp: { value: time },
    });
    handle.dispatchEvent(event);
    fixture.detectChanges();
  }

  return { fixture, dialog, handle, pointer };
}

it('keeps the natural height by default while allowing downward dismissal gestures', () => {
  const { fixture, dialog, handle, pointer } = setup();
  expect(dialog.style.minHeight).toBe('');
  handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
  fixture.detectChanges();
  expect(dialog.style.height).toBe('');
  pointer('pointerdown', 400, 0);
  pointer('pointermove', 200, 500);
  expect(dialog.style.height).toBe('');
  pointer('pointermove', 440, 900);
  expect(dialog.style.getPropertyValue('--drag-y')).toBe('40px');
  expect(dialog.style.height).toBe('');
});

it('returns to automatic height when resizing is disabled', () => {
  const { fixture, dialog, handle } = setup();
  fixture.componentRef.setInput('resizable', true);
  fixture.detectChanges();
  handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
  fixture.detectChanges();
  expect(dialog.style.height).toBe('65svh');
  fixture.componentRef.setInput('resizable', false);
  fixture.detectChanges();
  expect(dialog.style.height).toBe('');
  expect(dialog.style.minHeight).toBe('');
});

it('keeps the chosen height and pulls the sheet down only below 30svh', () => {
  const { fixture, dialog, pointer } = setup();
  fixture.componentRef.setInput('resizable', true);
  fixture.detectChanges();
  expect(dialog.style.minHeight).toBe('30svh');
  pointer('pointerdown', 400, 0);
  pointer('pointermove', 20, 500);
  expect(dialog.style.height).toBe('90svh');
  pointer('pointercancel', 20, 600);
  expect(dialog.style.height).toBe('');
  pointer('pointerdown', 300, 700);
  pointer('pointermove', 270, 900);
  pointer('pointerup', 270, 1000);
  expect(dialog.style.height).toBe('63svh');

  pointer('pointerdown', 370, 1200);
  pointer('pointermove', 730, 1900);
  expect(dialog.style.height).toBe('30svh');
  expect(dialog.style.getPropertyValue('--drag-y')).toBe('30px');
  pointer('pointerup', 730, 2000);
  expect(dialog.style.getPropertyValue('--drag-y')).toBe('');
  expect(dialog.style.height).toBe('30svh');
  expect(dialog.open).toBe(true);
});
