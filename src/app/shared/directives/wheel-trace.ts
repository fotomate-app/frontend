import { computed, signal } from '@angular/core';

export interface WheelSample {
  time: number;
  deltaX: number;
  deltaY: number;
  mode: number;
  before: string;
  state: string;
  distance: number;
  threshold: number;
  restart?: string;
  committed: boolean;
}

type Entry = WheelSample & {
  stack: number;
  index: number;
  gap: number;
  animationsDisabled: boolean;
};

// One recording shared by all stacks on the Explore page.
export class WheelTrace {
  readonly enabled = signal(false);
  readonly animationsDisabled = signal(false);
  readonly latest = signal<Entry | undefined>(undefined);
  readonly commits = signal(0);
  readonly full = signal(false);
  private readonly entries: Entry[] = [];
  private readonly ids = new WeakMap<object, number>();
  private nextId = 1;

  readonly graph = computed(() => {
    this.latest();
    const samples = this.entries.slice(-120);
    const scale = 32 / Math.max(1, ...samples.map((s) => Math.abs(s.deltaX)));
    return samples.map((s, i) => ({
      x: i * 2 + 1,
      y: 35 - s.deltaX * scale,
      commit: s.committed,
    }));
  });

  record(owner: object, index: number, sample: WheelSample) {
    if (this.full()) return;
    const stack = this.ids.get(owner) ?? this.nextId++;
    this.ids.set(owner, stack);
    const gap = sample.time - (this.entries.at(-1)?.time ?? sample.time);
    const entry = { ...sample, stack, index, gap, animationsDisabled: this.animationsDisabled() };
    this.entries.push(entry);
    this.latest.set(entry);
    if (sample.committed) this.commits.update((n) => n + 1);
    if (this.entries.length >= 10000) this.full.set(true);
  }

  reset() {
    this.entries.length = 0;
    this.latest.set(undefined);
    this.commits.set(0);
    this.full.set(false);
  }

  download() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(this.entries)], { type: 'application/json' }),
    );
    link.download = 'wheel-trace-' + Date.now() + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
}
