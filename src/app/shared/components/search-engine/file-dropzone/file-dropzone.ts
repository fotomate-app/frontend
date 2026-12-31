import { afterNextRender, inject, Injector, Component, computed, ElementRef, input, model, output, signal, viewChild, viewChildren } from '@angular/core';

type DragDropState = 'idle' | 'dragging' | 'dropped'

export type FileSelectionError =
  | { kind: 'maxFiles'; names: readonly string[]; limit: number }
  | { kind: 'duplicate'; names: readonly string[] }
  | { kind: 'acceptedTypes'; names: readonly string[]; types: readonly string[] }
  | { kind: 'maxSize'; names: readonly string[]; limit: number };

export interface FileSelectionResult {
  accepted: readonly File[];
  errors: readonly FileSelectionError[];
}

interface RejectedFiles {
  duplicates: Set<string>;
  unsupported: string[];
  oversized: string[];
  overflow: string[];
}

type RejectionReason = keyof RejectedFiles;

@Component({
  selector: 'file-dropzone',
  styleUrl: './file-dropzone.css',
  templateUrl: './file-dropzone.html',
  host: {
    '[attr.data-state]': 'state()',
    '(dragenter)': 'onEnter($event)',
    '(dragover)': 'onOver($event)',
    '(dragleave)': 'onLeave()',
    '(drop)': 'drop($event)',
  },
})
export class FileDropZone {
  private readonly injector = inject(Injector);
  readonly files = model<readonly File[]>([]);
  readonly acceptedFormats = input('');
  readonly maxFiles = input(1);
  readonly replaceOnDrop = input(false);
  readonly maxSizePerFile = input<number>();
  readonly promptErrors = input(true);
  readonly pickerDisabled = input(false);
  readonly selectionProcessed = output<FileSelectionResult>();

  protected readonly dragging = signal(false);

  readonly state = computed<DragDropState>(() =>
    this.dragging() ? 'dragging' : this.files().length ? 'dropped' : 'idle',
  );

  private readonly removeButtons = viewChildren<ElementRef<HTMLButtonElement>>('removeBtn');
  private readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>('ref');
  private pendingReplacement: File | null = null;
  private readonly picker = viewChild.required<ElementRef<HTMLButtonElement>>('picker');

  /** Given that we are listening to the whole component and that it has child elements,
   * entering a child fires another dragenter event before the previous target leaves.
   * Therefore, we handle a depth counter which results to zero at the end.
   * enter the host: depth = 1, enter a child inside: depth = 2,
   * exit the child: depth = 1, exit the parent depth = 0 */
  private depth = 0;

  protected onEnter(event: DragEvent) {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    this.depth++;
    this.dragging.set(true);
  }

  protected onOver(event: DragEvent) {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    this.dragging.set(true);
  }

  protected onLeave() {
    this.depth = Math.max(0, this.depth - 1);
    if (this.depth === 0) this.dragging.set(false);
  }

  protected drop(event: DragEvent) {
    event.preventDefault();
    this.depth = 0;
    this.dragging.set(false);
    if (!event.dataTransfer) return;
    const files = Array.from(event.dataTransfer.files);
    const replace = this.replaceOnDrop() && this.maxFiles() === 1 && files.length === 1;
    this.select(files, replace ? this.files()[0] : null);
  }

  openPicker() {
    this.showPicker(null);
  }

  replaceFile(file: File) {
    if (this.files().includes(file)) this.showPicker(file);
  }

  private showPicker(target: File | null) {
    this.pendingReplacement = target;
    const input = this.fileInput().nativeElement;
    input.multiple = !target && this.maxFiles() > 1;
    input.click();
  }

  protected resetPicker() {
    this.pendingReplacement = null;
    this.fileInput().nativeElement.multiple = this.maxFiles() > 1;
  }

  protected onChange(input: HTMLInputElement) {
    const files = Array.from(input.files ?? []);
    input.value = ''; // Reset the input so selecting the same file again triggers a change event
    const target = this.pendingReplacement;
    this.resetPicker();
    this.select(files, target);
  }

  removeFile(file: File, event?: MouseEvent) {
    const index = this.files().indexOf(file);
    if (index < 0) return;
    const remaining = this.files().filter((_, i) => i !== index);
    this.files.set(remaining);

    if (event && event.detail > 0) return;

    if (!remaining.length && this.pickerDisabled()) {
      // The parent re-enables the picker on the next render.
      afterNextRender(() => this.picker().nativeElement.focus(), { injector: this.injector });
      return;
    }

    const next = this.removeButtons()[Math.min(index, remaining.length - 1)];
    (next ?? this.picker()).nativeElement.focus();
  }

  private select(files: readonly File[], target: File | null = null) {
    if (!files.length) return;

    const current = this.files();
    if (target && !current.includes(target)) return;

    const result = target
      ? this.validateSelection(files.slice(0, 1), current.filter(file => file !== target))
      : this.validateSelection(files, current);
    if (result.accepted.length) {
      this.files.set(target
        ? current.map(file => file === target ? result.accepted[0] : file)
        : [...current, ...result.accepted]);
    }

    if (result.errors.length && this.promptErrors()) this.promptErrorMessages(result.errors);

    this.selectionProcessed.emit(result);
  }

  private validateSelection(files: readonly File[], current: readonly File[]): FileSelectionResult {
    const seen = new Set(current.map(fileKey));
    const formats = parseAcceptedFormats(this.acceptedFormats());
    const accepted: File[] = [];
    const rejected: RejectedFiles = {
      duplicates: new Set(),
      unsupported: [],
      oversized: [],
      overflow: [],
    };

    for (const file of files) {
      const key = fileKey(file);
      const reason = this.validateFile(file, seen.has(key), formats, current.length + accepted.length,);
      if (reason === 'duplicates') {
        rejected.duplicates.add(file.name);
      } else if (reason) {
        rejected[reason].push(file.name);
      } else {
        seen.add(key);
        accepted.push(file);
      }
    }

    return { accepted, errors: this.buildErrors(rejected, formats) };
  }

  private validateFile(
    file: File,
    isDuplicate: boolean,
    formats: readonly string[],
    count: number,
  ): RejectionReason | null {
    if (isDuplicate) return 'duplicates';
    if (!isAcceptedFormat(file, formats)) return 'unsupported';

    const maxSize = this.maxSizePerFile();
    if (maxSize !== undefined && file.size > maxSize) return 'oversized';
    if (count >= this.maxFiles()) return 'overflow';

    return null;
  }

  private buildErrors(rejected: RejectedFiles, formats: readonly string[]): FileSelectionError[] {
    const { duplicates, unsupported, oversized, overflow } = rejected;
    const maxSize = this.maxSizePerFile();
    const errors: FileSelectionError[] = [];

    if (duplicates.size) errors.push({ kind: 'duplicate', names: [...duplicates] });
    if (unsupported.length) {
      errors.push({ kind: 'acceptedTypes', names: unsupported, types: formats });
    }
    if (oversized.length && maxSize !== undefined) {
      errors.push({ kind: 'maxSize', names: oversized, limit: maxSize });
    }
    if (overflow.length) {
      errors.push({ kind: 'maxFiles', names: overflow, limit: this.maxFiles() });
    }
    return errors;
  }

  private promptErrorMessages(errors: readonly FileSelectionError[]) {
    const messages = errors.map((error) => {
      const names = error.names.join(', ');
      switch (error.kind) {
        case 'maxFiles':
          return `Maximum files: ${error.limit}. \n\nSkipped: ${names}`;
        case 'duplicate':
          return `Duplicate detected: ${names}`;
        case 'acceptedTypes':
          return `Unsupported format: ${names} \n\nAccepted formats: ${error.types.join(', ')}`;
        case 'maxSize':
          return `Too large: ${names} \n\nMaximum size per file: ${error.limit} bytes`;
      }
    });
    window.alert(messages.join('\n'));
  }
}

function fileKey(file: File): string {
  return JSON.stringify([file.name, file.size, file.type, file.lastModified]);
}

function parseAcceptedFormats(formats: string): string[] {
  return formats
    .toLowerCase()
    .split(',')
    .map((type) => type.trim())
    .filter(Boolean);
}

function isAcceptedFormat(file: File, formats: readonly string[]): boolean {
  return formats.length === 0 || formats.some((type) => matchesType(file, type));
}

function matchesType(file: File, type: string): boolean {
  if (type.startsWith('.')) return file.name.toLowerCase().endsWith(type);
  if (type.endsWith('/*')) return file.type.startsWith(type.slice(0, -1));
  return file.type === type;
}
