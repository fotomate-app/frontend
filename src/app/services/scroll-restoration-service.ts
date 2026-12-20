import { inject, Service } from '@angular/core';
import { NavigationEnd, NavigationStart, Router, Scroll } from '@angular/router';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type Lenis from 'lenis';

@Service()
export class ScrollRestorationService {
  private readonly router = inject(Router);

  connect(lenis: Lenis): () => void {
    const positions = new Map<number, number>();
    let targetY = 0;

    const jumpTo = (y: number) => {
      lenis.scrollTo(y, { immediate: true });
    };

    const navigation = this.router.events.subscribe((event) => {
      if (event instanceof NavigationStart) {
        lenis.reset();
        const current = this.router.lastSuccessfulNavigation();
        if (current) positions.set(current.id, window.scrollY);
        targetY = positions.get(event.restoredState?.navigationId ?? 0) ?? 0;
      } else if (event instanceof NavigationEnd) {
        // Angular's Scroll event can arrive one frame after the new page appears.
        jumpTo(targetY);
      } else if (event instanceof Scroll && event.position) {
        // Pins can change the scroll range after the destination renders.
        ScrollTrigger.refresh();
        lenis.resize();
        jumpTo(event.position[1]);
      }
    });

    return () => navigation.unsubscribe();
  }
}
