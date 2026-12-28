import { NgOptimizedImage } from '@angular/common';
import { Component, computed, effect, model, signal } from '@angular/core';
import { FileDropZone, FileSelectionError } from '../../file-dropzone/file-dropzone';
import { SpriteSvgIcon } from '../../sprite-svg-icon/sprite-svg-icon';

@Component({
  selector: 'visual-search',
  imports: [FileDropZone, NgOptimizedImage, SpriteSvgIcon],
  templateUrl: './visual-search.html',
  styleUrl: './visual-search.css',
  host: {
    role: 'region',
    'aria-label': 'Search by image',
  },
})
export class VisualSearch {
  readonly image = model<File | null>(null);
  protected readonly previewUrl = signal<string | null>(null);

  protected readonly maxSizeBytes = 5120000;
  private readonly acceptedFormats = ['jpeg', 'png'] as const;
  protected readonly acceptedMimeTypes = this.acceptedFormats.map(format => `image/${format}`).join(', ');

  private readonly error = signal<FileSelectionError | undefined>(undefined);
  protected readonly errorMessage = computed(() => {
    const error = this.error();
    switch (error?.kind) {
      case 'acceptedTypes':
        return `Invalid format. Accepted formats: ${this.acceptedFormats.join(', ').toUpperCase()}.`;
      case 'maxSize':
        return `File too large. Maximum size: ${error.limit / 1_000_000} MB.`;
      default:
        return undefined;
    }
  });

  constructor() {
    effect((onCleanup) => {

      const file = this.image();
      if (!file) {
        this.previewUrl.set(null);
        return;
      }

      const url = URL.createObjectURL(file);
      this.previewUrl.set(url);
      onCleanup(() => URL.revokeObjectURL(url));
    });
  }

  protected handle(errors: readonly FileSelectionError[]) {
    this.error.set(errors[0]);
  }

  protected setImage(files: readonly File[]) {
    this.error.set(undefined);
    this.image.set(files[0] ?? null);
  }
}
