import { CdkMonitorFocus } from '@angular/cdk/a11y';
import { NgOptimizedImage } from '@angular/common';
import { afterNextRender, Component, DestroyRef, inject, signal } from '@angular/core';
import { ThemeService } from '../../services/theme-service';
import { SpriteSvgIcon } from '../../shared/components/sprite-svg-icon/sprite-svg-icon';

@Component({
  imports: [CdkMonitorFocus, NgOptimizedImage, SpriteSvgIcon],
  selector: 'app-auth',
  styleUrl: './auth.css',
  templateUrl: './auth.html',
})
export class Auth {
  private themeService = inject(ThemeService);

  private readonly images = [
    'https://images.pexels.com/photos/29876516/pexels-photo-29876516.jpeg',
    'https://images.pexels.com/photos/16104931/pexels-photo-16104931.jpeg',
    'https://images.pexels.com/photos/7596769/pexels-photo-7596769.jpeg',
    'https://images.pexels.com/photos/7596764/pexels-photo-7596764.jpeg',
    'https://images.pexels.com/photos/34609672/pexels-photo-34609672.jpeg',
    'https://images.pexels.com/photos/34628719/pexels-photo-34628719.jpeg',
    'https://images.pexels.com/photos/20212665/pexels-photo-20212665.jpeg',
    'https://images.pexels.com/photos/14913406/pexels-photo-14913406.jpeg',
    'https://images.pexels.com/photos/32830088/pexels-photo-32830088.jpeg',
    'https://images.pexels.com/photos/8540629/pexels-photo-8540629.jpeg',
    'https://images.pexels.com/photos/13065912/pexels-photo-13065912.jpeg',
    'https://images.pexels.com/photos/19274820/pexels-photo-19274820.jpeg',
    'https://images.pexels.com/photos/7171337/pexels-photo-7171337.jpeg',
    'https://images.pexels.com/photos/33507826/pexels-photo-33507826.jpeg',
    'https://images.pexels.com/photos/32032746/pexels-photo-32032746.jpeg',
    'https://images.pexels.com/photos/6487145/pexels-photo-6487145.jpeg',
    'https://images.pexels.com/photos/40546167/pexels-photo-40546167.jpeg',
    'https://images.pexels.com/photos/16152996/pexels-photo-16152996.jpeg',
    'https://images.pexels.com/photos/12056632/pexels-photo-12056632.jpeg',
    'https://images.pexels.com/photos/29594710/pexels-photo-29594710.jpeg',
  ].map(url => url + '?auto=compress&cs=tinysrgb&w=1152');

  protected readonly photos = signal<string[]>([]);
  protected readonly current = signal(0);
  protected readonly previous = signal<number | null>(null);
  protected readonly paused = signal(false);
  private readonly loaded = new Set<number>();
  private readonly shown = new Set<number>([0]);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (!window.matchMedia) return;
      const desktop = window.matchMedia('(width >= 80rem)');
      const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
      let timer: number | undefined;

      const syncMotion = () => this.paused.set(motion.matches);
      const syncLayout = () => {
        window.clearInterval(timer);
        if (!desktop.matches) return;
        if (!this.photos().length) {
          const start = Math.floor(Math.random() * this.images.length);
          this.photos.set([...this.images.slice(start), ...this.images.slice(0, start)]);
        }
        timer = window.setInterval(() => {
          if (!this.paused() && !document.hidden) this.advance();
        }, 5000);
      };

      syncMotion();
      syncLayout();
      motion.addEventListener('change', syncMotion);
      desktop.addEventListener('change', syncLayout);
      destroyRef.onDestroy(() => {
        window.clearInterval(timer);
        motion.removeEventListener('change', syncMotion);
        desktop.removeEventListener('change', syncLayout);
      });
    });
  }

  protected markLoaded(index: number) {
    this.loaded.add(index);
  }

  protected togglePlayback() {
    this.paused.update(value => !value);
  }

  private advance() {
    const current = this.current();
    const available = [...this.loaded].filter(index => index !== current);
    if (!available.length) return;

    // Drawing without replacement keeps the DOM stable while photos load.
    let remaining = available.filter(index => !this.shown.has(index));
    if (!remaining.length) {
      this.shown.clear();
      remaining = available;
    }

    const next = remaining[Math.floor(Math.random() * remaining.length)];
    this.shown.add(next);
    this.previous.set(current);
    this.current.set(next);
  }
}
