import { Component, computed, inject } from '@angular/core';
import { WheelTrace } from '../../shared/directives/wheel-trace';

@Component({
  selector: 'app-wheel-panel',
  template: `
    <aside aria-label="Wheel diagnostics">
      <strong>Wheel commits across stacks · {{ trace.commits() }}</strong>
      @if (trace.latest(); as event) {
        <div>Stack {{ event.stack }} · Index {{ event.index }} · Last {{ event.state }}</div>
        <div>ΔX {{ event.deltaX.toFixed(1) }} · Gap {{ event.gap.toFixed(1) }} ms</div>
        <div>Distance {{ event.distance.toFixed(1) }} / {{ event.threshold.toFixed(1) }} px</div>
      } @else {
        <div>Swipe over a photo to record</div>
      }
      <svg viewBox="0 0 240 70" aria-hidden="true">
        <path d="M0 35H240" stroke="#64748b" />
        <polyline [attr.points]="points()" fill="none" stroke="#67e8f9" />
        @for (point of markers(); track point.x) {
          <circle [attr.cx]="point.x" [attr.cy]="point.y" r="3" fill="#fde047" />
        }
      </svg>
      <div>Horizontal delta · Dots mark commits</div>
      <label>
        <input
          type="checkbox"
          [checked]="trace.animationsDisabled()"
          (change)="toggleAnimations()"
        />
        Disable card animations
      </label>
      @if (trace.full()) {
        <p role="status">10,000 events recorded. Save and reset to resume.</p>
      }
      <button type="button" (click)="trace.reset()">Reset</button>
      <button type="button" [disabled]="!trace.latest()" (click)="trace.download()">
        Save JSON
      </button>
    </aside>
  `,
  styles: `
    aside {
      position: fixed;
      bottom: 1rem;
      right: 1rem;
      z-index: 9999;
      width: min(19rem, 100vw - 2rem);
      max-height: 80dvh;
      overflow: auto;
      background: #101827;
      color: white;
      padding: 1rem;
      border-radius: 0.75rem;
      font: 0.8rem/1.6 monospace;
    }
    svg,
    label {
      display: block;
      margin-block: 0.5rem;
    }
    button {
      padding: 0.3rem 0.6rem;
      border: 1px solid;
      margin-right: 0.5rem;
    }
    button:disabled {
      opacity: 0.6;
    }
    :focus-visible {
      outline: 2px solid #fde047;
      outline-offset: 2px;
    }
  `,
})
export class WheelPanel {
  protected readonly trace = inject(WheelTrace);
  protected readonly points = computed(() =>
    this.trace
      .graph()
      .map((p) => [p.x, p.y].join(','))
      .join(' '),
  );
  protected readonly markers = computed(() => this.trace.graph().filter((p) => p.commit));

  protected toggleAnimations() {
    this.trace.animationsDisabled.update((value) => !value);
  }
}
