import { afterNextRender, DestroyRef, inject, Service } from '@angular/core';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { ScrollRestorationService } from './scroll-restoration-service';

@Service()
export class SmoothScrollService {
  constructor() {
    const destroyRef = inject(DestroyRef);
    const scrollRestoration = inject(ScrollRestorationService);

    afterNextRender(() => {
      gsap.registerPlugin(ScrollTrigger);
      if (ScrollTrigger.isTouch === 1) return;

      ScrollTrigger.clearScrollMemory('manual');

      const media = gsap.matchMedia();

      media.add('(prefers-reduced-motion: no-preference)', () => {
        const viewport = window.visualViewport;
        const lenis = new Lenis({
          lerp: 0.15,
          autoRaf: false,
          // A diagonal trackpad pan needs both axes while pinch-zoomed.
          virtualScroll: () => (viewport?.scale ?? 1) <= 1,
        });
        const cancelMomentum = () => {
          if (viewport && viewport.scale > 1 && lenis.isScrolling === 'smooth') lenis.reset();
        };
        viewport?.addEventListener('resize', cancelMomentum);
        const tick = (seconds: number) => lenis.raf(seconds * 1000);

        lenis.on('scroll', ScrollTrigger.update);
        gsap.ticker.add(tick);
        const disconnect = scrollRestoration.connect(lenis);

        return () => {
          viewport?.removeEventListener('resize', cancelMomentum);
          disconnect();
          gsap.ticker.remove(tick);
          lenis.destroy();
        };
      });

      destroyRef.onDestroy(() => media.revert());
    });
  }
}
