import { DOCUMENT } from '@angular/common';
import { inject, Service, signal } from '@angular/core';

export type Theme = 'light' | 'dark';

const THEME_KEY = 'theme';

@Service()
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly _active = signal<Theme>(this.readTheme());
  readonly active = this._active.asReadonly();

  constructor() {
    this.applyTheme(this.active());
  }

  readonly toggleTheme = () => {
    const view = this.document.defaultView;
    if (this.document.startViewTransition && view?.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      this.document.startViewTransition(() => this.switchTheme());
      return;
    }

    this.switchTheme();
  };

  private switchTheme(): void {
    this._active.update(theme => theme === 'light' ? 'dark' : 'light');
    this.applyTheme(this.active());
    try {
      this.document.defaultView?.localStorage.setItem(THEME_KEY, this.active());
    } catch {
      // Keep the selection for this page when storage is blocked.
    }
  }

  private applyTheme(theme: Theme): void {
    this.document.documentElement.setAttribute('data-theme', theme);
  }

  private readTheme(): Theme {
    try {
      return this.document.defaultView?.localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  }
}
