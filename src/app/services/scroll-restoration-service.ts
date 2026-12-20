import { inject, Service } from '@angular/core';
import { NavigationEnd, NavigationStart, Router, Scroll } from '@angular/router';
import type { ScrollSmoother } from 'gsap/ScrollSmoother';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

@Service()
export class ScrollRestorationService {
  private readonly router = inject(Router);

  connect(smoother: ScrollSmoother, onRestore: () => void): () => void {
    const positions = new Map<number, number>();
    let targetY = 0;

    const jumpTo = (y: number) => {
      smoother.scrollTop(y);
      onRestore();
    };

    const navigation = this.router.events.subscribe((event) => {
      if (event instanceof NavigationStart) {
        const current = this.router.lastSuccessfulNavigation();
        if (current) positions.set(current.id, window.scrollY);
        targetY = positions.get(event.restoredState?.navigationId ?? 0) ?? 0;
      } else if (event instanceof NavigationEnd) {
        // Angular's Scroll event can arrive one frame after the new page appears.
        jumpTo(targetY);
      } else if (event instanceof Scroll && event.position) {
        // Pins can change the scroll range after the destination renders.
        ScrollTrigger.refresh();
        smoother.refresh();
        jumpTo(event.position[1]);
      }
    });

    return () => navigation.unsubscribe();
  }
}
