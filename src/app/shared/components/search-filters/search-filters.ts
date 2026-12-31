import { NgTemplateOutlet } from '@angular/common';
import { afterNextRender, afterRenderEffect, Component, computed, DestroyRef, inject, model, signal, viewChild } from '@angular/core';
import { form, FormField, min } from '@angular/forms/signals';
import { Button } from '../basics/button/button';
import { Checkbox } from '../basics/checkbox/checkbox';
import { InputField } from '../basics/input-field/input-field';
import { RatingSelector } from '../basics/rating-selector/rating-selector';
import { DatePicker, DateRange } from '../date-picker/date-picker';
import { SpriteSvgIcon } from '../basics/sprite-svg-icon/sprite-svg-icon';
import { BottomSheet } from '../overlays/bottom-sheet/bottom-sheet';
import { OverlayDialog } from '../overlays/overlay-dialog/overlay-dialog';

export interface SearchCriteria {
  location: string;
  date: Date | null;
  flexible: boolean;
  useRange: boolean;
  range: DateRange;
  minimum: number | null;
  maximum: number | null;
  rating: number | null;
}

export function emptyCriteria(): SearchCriteria {
  return {
    location: '', date: null, flexible: false, useRange: false,
    range: { start: null, end: null }, minimum: null, maximum: null, rating: null,
  };
}

@Component({
  imports: [
    BottomSheet, Button, Checkbox, DatePicker, FormField, InputField,
    NgTemplateOutlet, OverlayDialog, RatingSelector, SpriteSvgIcon,
  ],
  selector: 'search-filters',
  host: {
    '[class.pointer-focus]': 'pointerFocus()',
    '(pointerdown)': 'pointerFocus.set(true)',
    '(keydown)': 'onKeyDown($event)',
  },
  styleUrl: './search-filters.css',
  templateUrl: './search-filters.html',
})
export class SearchFilters {
  readonly criteria = model<SearchCriteria>(emptyCriteria());
  private readonly draft = signal(emptyCriteria());
  protected readonly fields = form(this.draft, schema => {
    min(schema.minimum, 0);
    min(schema.maximum, 0);
  });
  protected readonly budgetError = computed(() => {
    const { minimum, maximum } = this.draft();
    if (minimum !== null && maximum !== null && minimum > maximum) {
      return 'Maximum budget must be at least the minimum.';
    }
    return '';
  });

  private readonly dialog = viewChild(OverlayDialog);
  private readonly sheet = viewChild(BottomSheet);
  protected readonly pointerFocus = signal(false);
  protected readonly useSheet = signal(false);
  protected readonly isOpen = signal(false);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const media = window.matchMedia('(width <= 40rem)');
      const syncLayout = () => this.useSheet.set(media.matches);
      syncLayout();
      media.addEventListener('change', syncLayout);
      destroyRef.onDestroy(() => media.removeEventListener('change', syncLayout));
    });

    afterRenderEffect(() => this.dialog()?.open());
  }

  protected onFieldKeyDown(event: KeyboardEvent): void {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    if (event.repeat) return;

    if (event.target instanceof HTMLInputElement) {
      event.target.blur();
    }
  }

  protected onKeyDown(event: KeyboardEvent): void {
    // Typing in a field does not change how it received focus.
    if (event.key === 'Tab') this.pointerFocus.set(false);
  }

  open(event?: MouseEvent): void {
    if (this.isOpen()) return;
    this.pointerFocus.set((event?.detail ?? 0) > 0);
    this.fields().reset(this.criteria());
    this.isOpen.set(true);
  }

  protected reset(): void {
    this.fields().reset(emptyCriteria());
  }

  protected apply(event: SubmitEvent): void {
    event.preventDefault();
    if (this.budgetError() || this.fields().invalid()) return;
    const draft = this.draft();
    this.criteria.set({
      ...draft,
      location: draft.location.trim(),
      date: draft.useRange ? null : draft.date,
      range: draft.useRange ? draft.range : { start: null, end: null },
    });
    this.close();
  }

  close(): void {
    const sheet = this.sheet();
    if (sheet) {
      void sheet.dismiss();
      return;
    }
    this.dialog()?.close();
    this.isOpen.set(false);
  }
}
