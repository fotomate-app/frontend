import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender, Component, computed, ElementRef, inject, Injector, input, model, OnChanges, signal, viewChild,
} from '@angular/core';
import { SpriteSvgIcon } from '../basics/sprite-svg-icon/sprite-svg-icon';
import { BottomSheet } from '../overlays/bottom-sheet/bottom-sheet';
import { DateAvailability, localDay } from './date-availability';
import { DateRange, nextRange, rangeState } from './date-range';

export type { DateRange } from './date-range';

function shiftMonth(value: Date, offset: number) {
  const year = value.getFullYear();
  const month = value.getMonth() + offset;
  const last = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(last, value.getDate()));
}

@Component({
  selector: 'date-picker',
  host: {
    '(window:resize)': 'refreshLayout()',
    '(pointerdown)': 'pointerInteraction.set(true)',
    '(keydown)': 'pointerInteraction.set(false)',
  },
  imports: [BottomSheet, NgTemplateOutlet, SpriteSvgIcon],
  templateUrl: './date-picker.html',
  styleUrl: './date-picker.css',
})
export class DatePicker implements OnChanges {
  readonly locale = input('en-US');
  readonly mode = input<'auto' | 'sheet' | 'panel'>('auto');
  readonly sheetBreakpoint = input('25rem');
  readonly anchor = input<HTMLElement | null>(null);
  readonly alignment = input<'start' | 'center' | 'end'>('start');
  readonly offsetX = input('0px');
  readonly offsetY = input('0.625rem');
  readonly pointerInteraction = signal(false);
  readonly minDate = input<Date | null>(null);
  readonly maxDate = input<Date | null>(null);
  readonly dateFilter = input<((day: Date) => boolean) | null>(null);
  readonly selectionMode = input<'single' | 'range'>('single');
  readonly range = model<DateRange>({ start: null, end: null });
  protected readonly rangeMode = computed(() => this.selectionMode() === 'range');
  protected readonly dialogLabel = computed(() => this.rangeMode() ? 'Pick a date range' : 'Pick a date');
  protected readonly draft = signal<DateRange>({ start: null, end: null });
  protected readonly preview = signal<Date | null>(null);
  protected readonly pendingEnd = computed(() => !!this.draft().start && !this.draft().end);
  readonly date = model<Date | null>(null);
  protected readonly displayMode = signal<'panel' | 'sheet' | null>(null);
  readonly isOpen = computed(() => this.displayMode() !== null);
  private readonly injector = inject(Injector);
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('panel');
  private readonly sheet = viewChild(BottomSheet);
  private readonly surface = viewChild<ElementRef<HTMLElement>>('surface');
  private readonly grid = viewChild<ElementRef<HTMLTableElement>>('grid');
  private trigger?: HTMLElement;

  private readonly mediumDate = computed(() => new Intl.DateTimeFormat(this.locale(), { dateStyle: 'medium' }));
  private formatRange({ start, end }: DateRange) {
    if (!start || !end || end < start) return null;
    return this.mediumDate().formatRange(start, end);
  }

  protected readonly draftLabel = computed(() => {
    const { start, end } = this.draft();
    if (!start) return '';
    const formatter = this.mediumDate();
    const prefix = formatter.format(start) + ' -';
    return end ? prefix + ' ' + formatter.format(end) : prefix;
  });

  readonly dateLabel = computed(() => {
    if (this.rangeMode()) return this.formatRange(this.range());
    const date = this.date();
    return date ? this.mediumDate().format(date) : null;
  });

  protected readonly weekdays = computed(() => {
    const short = new Intl.DateTimeFormat(this.locale(), { weekday: 'short' });
    const long = new Intl.DateTimeFormat(this.locale(), { weekday: 'long' });
    return Array.from({ length: 7 }, (_, index) => {
      // January 1, 2024 was a Monday.
      const day = new Date(2024, 0, index + 1);
      return { short: short.format(day), long: long.format(day) };
    });
  });
  protected readonly fullDate = computed(() =>
    new Intl.DateTimeFormat(this.locale(), { dateStyle: 'full' }),
  );
  protected readonly today = signal(localDay(new Date()));
  private readonly availability = computed(() => {
    const max = this.maxDate();
    return new DateAvailability(localDay(this.minDate() ?? this.today()), max ? localDay(max) : null, this.dateFilter());
  });
  private readonly target = signal(this.today());
  protected readonly cursor = computed(() => this.availability().inMonth(this.target()));
  private readonly displayedDay = computed(() => this.cursor() ?? this.availability().clamp(this.target()));
  protected readonly todayDisabled = computed(() => !this.availability().allows(this.today()));
  protected readonly canApply = computed(() => {
    const { start, end } = this.draft();
    if (!start || !end) return !start && !end;
    return this.availability().allowsRange(start, end);
  });
  private readonly validPreview = computed(() => {
    const start = this.draft().start;
    const end = this.preview();
    return start && end && this.availability().allowsRange(start, end) ? end : null;
  });
  protected readonly selected = computed(() => {
    const value = this.date();
    return value ? localDay(value).getTime() : null;
  });
  protected readonly monthStart = computed(() => localDay(this.displayedDay(), 1 - this.displayedDay().getDate()));
  protected readonly previousDisabled = computed(() => this.monthStart() <= this.availability().min);
  protected readonly nextDisabled = computed(() => {
    const max = this.availability().max;
    return !!max && shiftMonth(this.monthStart(), 1) > max;
  });
  protected readonly monthLabel = computed(() =>
    new Intl.DateTimeFormat(this.locale(), { month: 'long', year: 'numeric' }).format(this.monthStart()),
  );
  private readonly days = computed(() => {
    const first = this.monthStart();
    const offset = (first.getDay() + 6) % 7;
    return Array.from({ length: 6 }, (_, week) =>
      this.weekdays().map((_, index) => {
        const day = localDay(first, week * 7 + index - offset);
        if (day.getMonth() !== first.getMonth()) return null;
        return { day, disabled: !this.availability().allows(day) };
      }),
    );
  });
  protected readonly weeks = computed(() =>
    this.days().map(week =>
      week.map(cell => {
        if (!cell) return null;
        const { day, disabled } = cell;
        const state = this.rangeMode() ? rangeState(day, this.draft(), this.validPreview()) : null;
        const selected = this.rangeMode()
          ? state === 'only' || state === 'start' || state === 'middle' || state === 'end'
          : day.getTime() === this.selected();
        return { day, state, selected, disabled };
      }),
    ),
  );

  open(event: MouseEvent) {
    const trigger = event.currentTarget;
    if (!(trigger instanceof HTMLElement) || this.isOpen()) return;

    this.trigger = trigger;
    const keyboardOpening = event.detail === 0;
    this.pointerInteraction.set(!keyboardOpening);

    const today = localDay(new Date());
    this.today.set(today);
    this.preview.set(null);
    const { start, end } = this.range();
    this.draft.set({
      start: start ? localDay(start) : null,
      end: end ? localDay(end) : null,
    });
    const date = this.rangeMode() ? start : this.date();
    this.target.set(date ? localDay(date) : today);
    this.syncLayout(keyboardOpening);
  }

  ngOnChanges() {
    this.refreshLayout();
  }

  protected refreshLayout() {
    if (this.isOpen()) this.syncLayout(!this.pointerInteraction());
  }

  private syncLayout(focusDay: boolean) {
    const requested = this.mode();
    const mode = requested === 'auto'
      ? (window.matchMedia(`(width < ${this.sheetBreakpoint()})`).matches ? 'sheet' : 'panel')
      : requested;
    if (mode === this.displayMode()) {
      this.positionPanel();
      return;
    }

    this.displayMode.set(mode);
    afterNextRender(() => {
      if (this.displayMode() !== mode) return;
      this.dialog()?.nativeElement.showModal();
      this.positionPanel();
      if (focusDay) this.focusDay();
      else this.surface()?.nativeElement.focus({ preventScroll: true });
    }, { injector: this.injector });
  }

  private positionPanel() {
    const panel = this.dialog()?.nativeElement;
    const anchor = this.anchor() ?? this.trigger;
    const calendar = this.surface()?.nativeElement;
    if (!panel?.open || !anchor || !calendar) return;

    const rect = anchor.getBoundingClientRect();
    const { width, height } = calendar.getBoundingClientRect();
    const alignment = this.alignment();
    const rtl = getComputedStyle(anchor).direction === 'rtl';
    const alignRight = rtl ? alignment === 'start' : alignment === 'end';
    let left = rect.left;
    if (alignment === 'center') left += (rect.width - width) / 2;
    else if (alignRight) left = rect.right - width;

    panel.style.setProperty('--panel-left', left + 'px');
    panel.style.setProperty('--anchor-bottom', rect.bottom + 'px');
    panel.style.setProperty('--panel-height', height + 'px');
  }

  protected choose(day: Date | null) {
    if (day && !this.availability().allows(day)) return;
    if (this.rangeMode()) {
      this.preview.set(null);
      if (day) this.target.set(day);
      const next = day ? nextRange(this.draft(), day) : { start: null, end: null };
      // Across a blocked day the clicked date starts a new range.
      if (next.start && next.end && !this.availability().allowsRange(next.start, next.end)) {
        this.draft.set({ start: day, end: null });
      } else {
        this.draft.set(next);
      }
      return;
    }
    this.date.set(day);
    this.close();
  }

  protected applyRange() {
    if (!this.canApply()) return;
    this.range.set(this.draft());
    this.close();
  }

  protected onBackdropPointerDown(event: PointerEvent) {
    if (event.target !== event.currentTarget || event.button !== 0) return;

    event.preventDefault();
    // Chrome restores focus synchronously on close, before the dialog's close event.
    const trigger = this.trigger;
    this.trigger = undefined;
    this.close();
    if (trigger === document.activeElement) trigger?.blur();
  }

  protected close() {
    this.dialog()?.nativeElement.close();
    void this.sheet()?.dismiss();
  }

  protected dismissed() {
    this.displayMode.set(null);
    if (this.trigger && document.activeElement !== this.trigger) {
      this.trigger.focus({ preventScroll: true, focusVisible: !this.pointerInteraction() });
    }
  }

  protected changeMonth(offset: number) {
    this.preview.set(null);
    this.target.set(shiftMonth(this.displayedDay(), offset));
  }

  protected navigate(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const day = this.displayedDay();
    const weekday = (day.getDay() + 6) % 7;
    const offsets = new Map([
      ['ArrowLeft', -1], ['ArrowRight', 1], ['ArrowUp', -7], ['ArrowDown', 7],
      ['Home', -weekday], ['End', 6 - weekday],
    ]);
    const offset = offsets.get(event.key);
    if (offset !== undefined) {
      const next = localDay(day, offset);
      const direction = offset < 0 ? -1 : 1;
      const limit = event.key === 'Home' || event.key === 'End' ? day : shiftMonth(next, direction);
      const step = event.key === 'Home' ? 1 : event.key === 'End' ? -1 : direction;
      const available = this.availability().find(next, step, limit);
      if (available) this.target.set(available);
    } else if (event.key === 'PageUp' || event.key === 'PageDown') {
      this.changeMonth((event.key === 'PageUp' ? -1 : 1) * (event.shiftKey ? 12 : 1));
    } else {
      return;
    }
    event.preventDefault();
    if (this.pendingEnd()) this.preview.set(this.cursor());
    afterNextRender(() => this.focusDay(), { injector: this.injector });
  }

  private focusDay() {
    const day = this.grid()?.nativeElement.querySelector<HTMLButtonElement>('button[tabindex="0"]');
    const fallback = this.surface()?.nativeElement.querySelector<HTMLButtonElement>('header button:enabled, footer button:enabled');
    (day ?? fallback)?.focus();
  }
}
