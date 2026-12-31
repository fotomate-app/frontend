export interface DateRange {
  start: Date | null;
  end: Date | null;
}

export function nextRange({ start, end }: DateRange, day: Date): DateRange {
  if (!start || end || day < start) return { start: day, end: null };
  return { start, end: day };
}

export function rangeState(day: Date, { start, end }: DateRange, preview: Date | null) {
  if (!start || day < start) return null;
  const last = end ?? preview;
  const firstDay = day.getTime() === start.getTime();
  const lastDay = last && day.getTime() === last.getTime();
  if (firstDay && (!last || last <= start)) return 'only';
  if (!last || day > last) return null;
  if (firstDay) return 'start';
  if (lastDay) return end ? 'end' : 'preview-end';
  return end ? 'middle' : 'preview';
}
