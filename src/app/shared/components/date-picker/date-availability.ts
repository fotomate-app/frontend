export function localDay(value: Date, offset = 0) {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate() + offset);
}

export class DateAvailability {
  constructor(
    readonly min: Date,
    readonly max: Date | null,
    private readonly filter: ((day: Date) => boolean) | null,
  ) {}

  clamp(day: Date) {
    if (day < this.min) return this.min;
    return this.max && day > this.max ? this.max : day;
  }

  allows(day: Date) {
    return day >= this.min && (!this.max || day <= this.max) && (!this.filter || this.filter(day));
  }

  allowsRange(start: Date, end: Date) {
    if (end < start || !this.allows(start) || !this.allows(end)) return false;
    if (!this.filter) return true;
    // Step by local calendar day, including across daylight saving changes.
    for (let day = localDay(start, 1); day < end; day = localDay(day, 1)) {
      if (!this.filter(day)) return false;
    }
    return true;
  }

  // A predicate may block every date, so never search indefinitely.
  find(day: Date, direction: 1 | -1, limit: Date) {
    for (let next = day; direction > 0 ? next <= limit : next >= limit; next = localDay(next, direction)) {
      if (this.allows(next)) return next;
    }
    return null;
  }

  inMonth(day: Date) {
    const target = this.clamp(day);
    const first = localDay(target, 1 - target.getDate());
    const last = new Date(target.getFullYear(), target.getMonth() + 1, 0);
    return this.find(target, 1, last) ?? this.find(localDay(target, -1), -1, first);
  }
}
