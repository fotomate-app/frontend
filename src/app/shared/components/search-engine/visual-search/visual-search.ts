import { NgOptimizedImage } from '@angular/common';
import { Component, computed, effect, input, model, signal } from '@angular/core';
import { Button } from '../../basics/button/button';
import { FileDropZone, FileSelectionError } from '../file-dropzone/file-dropzone';

@Component({
  selector: 'visual-search',
  imports: [Button, FileDropZone, NgOptimizedImage],
  templateUrl: './visual-search.html',
  styleUrl: './visual-search.css',
  host: {
    role: 'region',
    'aria-label': 'Search by image',
  },
})
export class VisualSearch {
  readonly showTitle = input(true);
  readonly image = model<File | null>(null);
  protected readonly corner = signal({ top: 0, right: 0 });
  protected readonly photoRatio = signal<number | null>(null);
  protected readonly previewUrl = signal<string | null>(null);

  protected readonly maxSizeBytes = 5120000;
  private readonly acceptedFormats = ['jpeg', 'png'] as const;
  protected readonly acceptedMimeTypes = this.acceptedFormats
    .map((format) => `image/${format}`)
    .join(', ');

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

  protected measurePhoto(photo: HTMLImageElement) {
    this.photoRatio.set(photo.naturalWidth / photo.naturalHeight);
    this.corner.set(
      this.image()?.type === 'image/png' ? visibleCorner(photo) : { top: 0, right: 0 },
    );
  }

  protected handle(errors: readonly FileSelectionError[]) {
    this.error.set(errors[0]);
  }

  protected setImage(files: readonly File[]) {
    this.error.set(undefined);
    this.image.set(files[0] ?? null);
  }
}

// Sample once per PNG, ignoring transparent margins and faint window shadows.
function visibleCorner(photo: HTMLImageElement) {
  const scale = Math.min(1, 512 / Math.max(photo.naturalWidth, photo.naturalHeight));
  const canvas = document.createElement('canvas');
  const width = canvas.width = Math.max(1, Math.round(photo.naturalWidth * scale));
  const height = canvas.height = Math.max(1, Math.round(photo.naturalHeight * scale));
  const context = canvas.getContext('2d');
  if (!context) return { top: 0, right: 0 };

  context.drawImage(photo, 0, 0, width, height);
  const { data } = context.getImageData(0, 0, width, height);
  let top = height;
  let right = width;
  for (let y = 0; y < height; y++) {
    for (let x = width - 1; x >= width - right; x--) {
      if (data[4 * (y * width + x) + 3] < 128) continue;
      top = Math.min(top, y);
      right = width - 1 - x;
      break;
    }
    if (right === 0) break;
  }
  return top === height ? { top: 0, right: 0 } : { top: 100 * top / height, right: 100 * right / width };
}
