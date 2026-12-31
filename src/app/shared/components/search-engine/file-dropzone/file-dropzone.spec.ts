import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FileDropZone, type FileSelectionResult } from './file-dropzone';

@Component({
  imports: [FileDropZone],
  template: '<file-dropzone>Choose a file</file-dropzone>',
})
class DragDropHost {}

it('projects content without a heading and labels the file picker', () => {
  const fixture = TestBed.createComponent(DragDropHost);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  expect(host.querySelector('h1')).toBeNull();
  expect(host.querySelector('.picker:enabled .sr-only')?.textContent?.trim()).toBe('Choose a file');
  expect(host.querySelector('.content:not([hidden])')?.textContent?.trim()).toBe('Choose a file');
});

@Component({
  imports: [FileDropZone],
  template: `
    <file-dropzone [(files)]="selected" [maxFiles]="limit()" acceptedFormats="image/png,.jpg" [maxSizePerFile]="4"
               (selectionProcessed)="results.push($event)"
               (filesChange)="batches.push($event)">
      <div idle>Idle</div>
      <div dragging>Dragging</div>
      <div selected>Selected</div>
    </file-dropzone>
  `,
})
class CustomHost {
  readonly selected = signal<readonly File[]>([]);
  readonly limit = signal(1);
  results: FileSelectionResult[] = [];
  batches: (readonly File[])[] = [];

}

function setup() {
  const fixture = TestBed.createComponent(CustomHost);
  fixture.detectChanges();
  const element = fixture.nativeElement.querySelector('file-dropzone') as HTMLElement;
  const content = () => element.querySelector('.content:not([hidden])')!.textContent?.trim();
  const drag = (type: string, files: File[] = [], types = ['Files']) => {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', { value: { files, types } });
    element.dispatchEvent(event);
    fixture.detectChanges();
    return event;
  };
  return { element, content, drag, fixture, host: fixture.componentInstance };
}

it('keeps projected states stable across child transitions and ignores text drags', () => {
  const { content, drag, host, element } = setup();
  expect(content()).toBe('Idle');
  drag('dragenter', [], ['text/plain']);
  expect(content()).toBe('Idle');
  drag('dragenter');
  drag('dragenter');
  expect(drag('dragover').defaultPrevented).toBe(true);
  drag('dragleave');
  expect(content()).toBe('Dragging');
  const file = new File(['abcd'], 'one.png', { type: 'image/png' });
  drag('drop', [file]);
  expect(host.batches).toEqual([[file]]);
  expect(content()).toBe('Selected');
  drag('dragenter');
  drag('dragleave');
  expect(content()).toBe('Selected');
  expect(element.dataset['state']).toBe('dropped');
});

it('rejects invalid batches and clears the error after a valid selection', () => {
  const { drag, host, element } = setup();
  const file = new File(['a'], 'photo.JPG');
  const errors = () => host.results.at(-1)?.errors;
  drag('drop', [new File(['12345'], 'photo.jpg')]);
  expect(errors()).toEqual([{ kind: 'maxSize', names: ['photo.jpg'], limit: 4 }]);
  drag('drop', [new File([], 'photo.gif')]);
  expect(errors()?.[0].kind).toBe('acceptedTypes');
  drag('drop', [new File(['12345'], 'photo.gif')]);
  expect(errors()).toEqual([{ kind: 'acceptedTypes', names: ['photo.gif'], types: ['image/png', '.jpg'] }]);
  expect(element.querySelector('[role="alert"]')).toBeNull();
  expect(host.batches).toEqual([]);
  drag('drop', [file]);
  expect(errors()).toEqual([]);
  expect(host.batches).toEqual([[file]]);
});

it('keeps the first file until the parent removes it', () => {
  const { drag, host, fixture } = setup();
  const first = new File([], 'first.jpg');
  const next = new File([], 'next.jpg');
  drag('drop', [first]);
  drag('drop', [next]);
  expect(host.selected()[0]).toBe(first);
  expect(host.batches).toHaveLength(1);
  expect(host.results.at(-1)?.errors).toMatchObject([{ kind: 'maxFiles', limit: 1 }]);
  host.selected.set([]);
  fixture.detectChanges();
  drag('drop', [next]);
  expect(host.selected()[0]).toBe(next);
  expect(host.results.at(-1)?.errors).toEqual([]);
});

it('rejects a third file across multiple drops', () => {
  const { drag, host, fixture } = setup();
  host.limit.set(2);
  fixture.detectChanges();
  for (const name of ['a.jpg', 'b.jpg', 'c.jpg']) {
    drag('drop', [new File([], name)]);
  }
  expect(host.selected().map(file => file.name)).toEqual(['a.jpg', 'b.jpg']);
  expect(host.results.at(-1)?.errors).toMatchObject([{ kind: 'maxFiles', limit: 2 }]);
});

it('uses the same validation for the native picker and rejects repeated selections at capacity', () => {
  const { element, host } = setup();
  const input = element.querySelector('input')!;
  expect(input.accept).toBe('image/png,.jpg');
  expect(input.multiple).toBe(false);
  const files = [new File([], 'invalid.txt')];
  Object.defineProperty(input, 'files', { value: files });
  input.dispatchEvent(new Event('change'));
  expect(host.batches).toEqual([]);
  files[0] = new File([], 'valid.jpg');
  input.dispatchEvent(new Event('change'));
  input.dispatchEvent(new Event('change'));
  expect(host.batches).toHaveLength(1);
});

it('shows the default prompt and supports multiple files with a wildcard type', () => {
  const fixture = TestBed.createComponent(FileDropZone);
  fixture.componentRef.setInput('maxFiles', 2);
  fixture.componentRef.setInput('accept', 'image/*');
  fixture.detectChanges();
  const element = fixture.nativeElement as HTMLElement;
  expect(element.querySelector('.content:not([hidden])')?.textContent?.trim())
    .toBe('Drop a file or click to select');
  const input = element.querySelector('input')!;
  expect(input.multiple).toBe(true);
  const files = ['image/png', 'image/jpeg'].map(type => new File([], 'photo', { type }));
  Object.defineProperty(input, 'files', { value: files });
  input.dispatchEvent(new Event('change'));
  expect(fixture.componentInstance.files()).toEqual(files);
});

it('removes only the chosen file and returns focus to the picker after the last removal', () => {
  const fixture = TestBed.createComponent(FileDropZone);
  fixture.componentRef.setInput('maxFiles', 2);
  const first = new File(['a'], 'photo.jpg');
  const second = new File(['b'], 'photo.jpg');
  fixture.componentRef.setInput('files', [first, second]);
  fixture.detectChanges();
  const element = fixture.nativeElement as HTMLElement;
  const remove = () => element.querySelector<HTMLButtonElement>('[aria-label="Remove photo.jpg"]')!;
  remove().click();
  fixture.detectChanges();
  expect(fixture.componentInstance.files()[0]).toBe(second);
  expect(document.activeElement).toBe(remove());
  remove().click();
  fixture.detectChanges();
  expect(fixture.componentInstance.files()).toEqual([]);
  expect(element.dataset['state']).toBe('idle');
  expect(document.activeElement).toBe(element.querySelector('.picker'));
});

it('rejects duplicate files within a drop and across the picker and drop zone', () => {
  const { drag, host, fixture, element } = setup();
  host.limit.set(3);
  fixture.detectChanges();
  const photo = () => new File(['a'], 'photo.jpg', { lastModified: 123 });
  const errors = () => host.results.at(-1)?.errors;
  const first = photo();
  drag('drop', [first, photo(), photo()]);
  expect(errors()).toEqual([{ kind: 'duplicate', names: ['photo.jpg'] }]);
  expect(host.selected()).toHaveLength(1);

  const input = element.querySelector('input')!;
  Object.defineProperty(input, 'files', { value: [photo(), new File([], 'other.jpg')] });
  input.dispatchEvent(new Event('change'));
  fixture.detectChanges();
  expect(errors()).toEqual([{ kind: 'duplicate', names: ['photo.jpg'] }]);
  expect(host.batches).toHaveLength(2);
  expect(host.selected()[0]).toBe(first);
  expect(host.selected()[1].name).toBe('other.jpg');

  drag('drop', [new File(['ab'], 'photo.jpg', { lastModified: 123 })]);
  expect(errors()).toEqual([]);
  expect(host.selected()).toHaveLength(3);
});

it('keeps the first valid files in order and reports only the latest batch of rejections', () => {
  const { drag, host, fixture } = setup();
  host.limit.set(3);
  fixture.detectChanges();
  const photo = (name: string) => new File([], name + '.jpg');
  const a = photo('a');
  drag('drop', [a]);
  drag('drop', [a, photo('b'), new File([], 'bad.gif'), new File(['12345'], 'big.jpg'),
    photo('c'), photo('d'), photo('e')]);
  expect(host.selected().map(file => file.name)).toEqual(['a.jpg', 'b.jpg', 'c.jpg']);
  expect(host.results).toHaveLength(2);
  expect(host.results[1].accepted.map(file => file.name)).toEqual(['b.jpg', 'c.jpg']);
  expect(host.results[1].errors).toEqual([
    { kind: 'duplicate', names: ['a.jpg'] },
    { kind: 'acceptedTypes', names: ['bad.gif'], types: ['image/png', '.jpg'] },
    { kind: 'maxSize', names: ['big.jpg'], limit: 4 },
    { kind: 'maxFiles', names: ['d.jpg', 'e.jpg'], limit: 3 },
  ]);
  drag('drop', [a]);
  expect(host.results.at(-1)).toEqual({ accepted: [], errors: [{ kind: 'duplicate', names: ['a.jpg'] }] });
  expect(host.batches).toHaveLength(2);
});

it.each([false, true])('does not focus the picker after a pointer removal (disabled: %s)', disabled => {
  const fixture = TestBed.createComponent(FileDropZone);
  fixture.componentRef.setInput('pickerDisabled', disabled);
  fixture.componentRef.setInput('files', [new File([], 'photo.jpg')]);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const focus = vi.spyOn(host.querySelector<HTMLButtonElement>('.picker')!, 'focus');

  host.querySelector('.remove')!.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true }));
  fixture.componentRef.setInput('pickerDisabled', false);
  fixture.detectChanges();

  expect(fixture.componentInstance.files()).toEqual([]);
  expect(focus).not.toHaveBeenCalled();
});

it('disables the picker and restores focus when re-enabled after removal', () => {
  const fixture = TestBed.createComponent(FileDropZone);
  fixture.componentRef.setInput('pickerDisabled', true);
  fixture.componentRef.setInput('files', [new File([], 'photo.jpg')]);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const picker = host.querySelector<HTMLButtonElement>('.picker')!;
  expect(getComputedStyle(picker).pointerEvents).toBe('none');
  expect(picker.querySelector('.sr-only')?.textContent).toBe('Choose a file');
  expect(picker.disabled).toBe(true);
  const open = vi.spyOn(host.querySelector('input')!, 'click').mockImplementation(() => undefined);
  picker.click();
  expect(open).not.toHaveBeenCalled();
  const remove = host.querySelector<HTMLButtonElement>('.remove')!;
  remove.focus();
  remove.click();
  fixture.componentRef.setInput('pickerDisabled', false);
  fixture.detectChanges();
  expect(document.activeElement).toBe(picker);
  picker.click();
  expect(open).toHaveBeenCalledTimes(1);
  expect(host.dataset['state']).toBe('idle');
});

it('replaces only the requested file after reordering and validates against the others', () => {
  const fixture = TestBed.createComponent(FileDropZone);
  const zone = fixture.componentInstance;
  const first = new File([], 'first.png');
  const second = new File([], 'second.png');
  const next = new File([], 'next.png');
  fixture.componentRef.setInput('maxFiles', 2);
  fixture.componentRef.setInput('promptErrors', false);
  zone.files.set([first, second]);
  fixture.detectChanges();
  const input = (fixture.nativeElement as HTMLElement).querySelector('input')!;
  const choose = (file: File) => {
    Object.defineProperty(input, 'files', { configurable: true, value: [file] });
    input.dispatchEvent(new Event('change'));
  };
  zone.replaceFile(first);
  expect(input.multiple).toBe(false);
  choose(second);
  expect(zone.files()[0]).toBe(first);
  zone.replaceFile(first);
  zone.files.set([second, first]);
  choose(next);
  expect(zone.files()[0]).toBe(second);
  expect(zone.files()[1]).toBe(next);
  expect(input.multiple).toBe(true);
  zone.removeFile(first);
  expect(zone.files()).toHaveLength(2);
  zone.replaceFile(next);
  zone.removeFile(next);
  choose(first);
  expect(zone.files()).toHaveLength(1);
  expect(zone.files()[0]).toBe(second);
});

it('preserves the original after cancellation or invalid replacement and keeps additions separate', () => {
  const fixture = TestBed.createComponent(FileDropZone);
  const zone = fixture.componentInstance;
  const original = new File([], 'original.png');
  fixture.componentRef.setInput('acceptedFormats', '.png');
  fixture.componentRef.setInput('promptErrors', false);
  fixture.componentRef.setInput('pickerDisabled', true);
  zone.files.set([original]);
  fixture.detectChanges();
  const element = fixture.nativeElement as HTMLElement;
  const input = element.querySelector('input')!;
  const picker = element.querySelector<HTMLButtonElement>('.picker')!;
  expect(picker.disabled).toBe(true);
  const choose = (file: File) => {
    Object.defineProperty(input, 'files', { configurable: true, value: [file] });
    input.dispatchEvent(new Event('change'));
  };
  zone.replaceFile(original);
  input.dispatchEvent(new Event('cancel'));
  expect(zone.files()[0]).toBe(original);
  zone.replaceFile(original);
  choose(new File([], 'bad.txt'));
  expect(zone.files()[0]).toBe(original);
  const next = new File([], 'next.png');
  zone.openPicker();
  choose(next);
  expect(zone.files()[0]).toBe(original);
  zone.replaceFile(original);
  choose(next);
  expect(zone.files()[0]).toBe(next);
});
