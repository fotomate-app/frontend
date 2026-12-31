import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DraggableSheet, SheetSide } from './draggable-sheet';

@Component({
  imports: [DraggableSheet],
  template: `
    <button #first>First</button>
    <button #second>Second</button>
    <draggable-sheet [trigger]="useFirst() ? first : second" [side]="side()" ariaLabel="Filters"
                     size="300px" [showHandle]="showHandle()" [edgeSize]="24" (dismissed)="dismissed()">
      <p>Filters</p>
    </draggable-sheet>
  `,
})
class Host {
  readonly side = signal<SheetSide>('right');
  readonly showHandle = signal(true);
  readonly useFirst = signal(true);
  readonly dismissed = vi.fn();
}

function setup(side: SheetSide = 'right') {
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.side.set(side);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const dialog = host.querySelector('dialog')!;
  const edge = host.querySelector<HTMLElement>('.edge')!;
  const overlay = host.querySelector<HTMLElement>('.sheet-backdrop')!;
  Object.assign(overlay, {
    showPopover: vi.fn(),
    hidePopover: vi.fn(),
    matches: () => false,
    getAnimations: () => [],
  });
  const handle = dialog.querySelector<HTMLButtonElement>('.handle');
  Object.assign(dialog, {
    showModal: () => { dialog.open = true; },
    close: () => {
      dialog.open = false;
      dialog.dispatchEvent(new Event('close'));
    },
    getAnimations: () => [],
    getBoundingClientRect: () => new DOMRect(0, 0, 300, 300),
    setPointerCapture: vi.fn(),
  });
  Object.defineProperties(dialog, { offsetWidth: { value: 300 }, offsetHeight: { value: 300 } });
  edge.setPointerCapture = vi.fn();
  const pointer = (target: HTMLElement, type: string, delta = 0) => {
    const horizontal = side === 'right' || side === 'left';
    target.dispatchEvent(new PointerEvent(type, {
      bubbles: true, isPrimary: true, pointerId: 1,
      clientX: 150 + (horizontal ? delta : 0),
      clientY: 150 + (horizontal ? 0 : delta),
    }));
  };
  return { fixture, host, dialog, edge, overlay, handle, pointer };
}

it.each<SheetSide>(['left', 'right', 'top', 'bottom'])(
  'targets the content for initial focus without adding a tab stop on the %s side',
  (side) => {
    const { dialog } = setup(side);
    const content = dialog.querySelector(':scope > .content[tabindex="-1"]');
    expect(content).not.toBeNull();
    expect(dialog.querySelector('[autofocus]')).toBe(content);
  },
);

it('can hide the lateral indicator without removing the vertical handle', () => {
  const { fixture, dialog } = setup();
  expect(dialog.classList.contains('show-handle')).toBe(true);
  fixture.componentInstance.showHandle.set(false);
  fixture.detectChanges();
  expect(dialog.classList.contains('show-handle')).toBe(false);
  fixture.componentInstance.side.set('bottom');
  fixture.detectChanges();
  expect(dialog.querySelector('button.handle')).toBeTruthy();
});

it('follows the current trigger and supports keyboard dismissal', async () => {
  const { fixture, host, dialog, edge } = setup();
  const [first, second] = host.querySelectorAll('button');
  fixture.componentInstance.useFirst.set(false);
  fixture.detectChanges();
  first.click();
  expect(dialog.open).toBe(false);
  second.click();
  expect(dialog.open).toBe(true);
  expect(dialog.getAttribute('aria-label')).toBe('Filters');
  expect(dialog.style.getPropertyValue('--size')).toBe('300px');
  expect(edge.style.getPropertyValue('--edge')).toBe('24px');
  dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
  await fixture.whenStable();
  expect(dialog.open).toBe(false);
  expect(fixture.componentInstance.dismissed).toHaveBeenCalledOnce();
});

it.each(['right', 'left', 'top', 'bottom'] as const)('drags inward and back to the %s edge', async side => {
  const { fixture, dialog, edge, overlay, handle, pointer } = setup(side);
  const inward = side === 'right' || side === 'bottom' ? -150 : 150;
  pointer(edge, 'pointerdown');
  pointer(edge, 'pointermove', inward);
  expect(dialog.style.getPropertyValue('--offset')).toBe('50%');
  expect(overlay.showPopover).toHaveBeenCalledOnce();
  expect(overlay.style.getPropertyValue('--opacity')).toBe('0.5');
  pointer(dialog, 'pointerup', inward);
  expect(dialog.open).toBe(true);
  expect(dialog.style.getPropertyValue('--offset')).toBe('');
  expect(overlay.style.getPropertyValue('--opacity')).toBe('');
  expect(handle !== null).toBe(side === 'top' || side === 'bottom');
  pointer(handle ?? dialog.querySelector('p')!, 'pointerdown');
  pointer(dialog, 'pointermove', -inward);
  expect(overlay.style.getPropertyValue('--opacity')).toBe('0.5');
  pointer(dialog, 'pointerup', -inward);
  await fixture.whenStable();
  expect(dialog.open).toBe(false);
  expect(overlay.hidePopover).toHaveBeenCalledOnce();
});

it('ignores outward gestures and rolls back cancelled opening gestures', async () => {
  const { fixture, dialog, edge, pointer } = setup();
  pointer(edge, 'pointerdown');
  pointer(edge, 'pointermove', 100);
  expect(dialog.open).toBe(false);
  pointer(edge, 'pointerdown');
  pointer(edge, 'pointermove', -100);
  expect(dialog.open).toBe(true);
  pointer(dialog, 'pointercancel');
  await fixture.whenStable();
  expect(dialog.open).toBe(false);
});

it('continues opening after capture transfers from the edge to the dialog', () => {
  const { edge, dialog, pointer } = setup();
  Object.assign(dialog, { hasPointerCapture: () => true });
  pointer(edge, 'pointerdown');
  pointer(edge, 'pointermove', -40);
  pointer(edge, 'lostpointercapture');
  pointer(dialog, 'pointermove', -150);
  expect(dialog.style.getPropertyValue('--offset')).toBe('50%');
  pointer(dialog, 'pointerup', -150);
  expect(dialog.open).toBe(true);
  expect(dialog.classList.contains('closing')).toBe(false);
});

it('reserves leftward swipes on the right edge while allowing scroll and pinch zoom', () => {
  const { edge, pointer, dialog } = setup();
  const prevented = (...touches: Pick<Touch, 'clientX' | 'clientY'>[]) => {
    const event = new Event('touchmove', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'touches', { value: touches });
    edge.dispatchEvent(event);
    return event.defaultPrevented;
  };

  pointer(edge, 'pointerdown');
  const inward = { clientX: 130, clientY: 155 };
  const vertical = { clientX: 145, clientY: 180 };
  expect(prevented(vertical)).toBe(false);
  expect(prevented({ clientX: 170, clientY: 150 })).toBe(false);
  expect(prevented(inward)).toBe(true);
  pointer(edge, 'pointermove', -20);
  expect(prevented(vertical)).toBe(true);
  expect(prevented(inward, vertical)).toBe(false);
  pointer(dialog, 'pointerup', -150);
  expect(prevented(inward)).toBe(false);
});
