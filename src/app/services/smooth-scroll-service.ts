import { afterNextRender, DestroyRef, DOCUMENT, inject, Service } from '@angular/core';
import { gsap } from 'gsap';
import { ScrollSmoother } from 'gsap/ScrollSmoother';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollRestorationService } from './scroll-restoration-service';

@Service()
export class SmoothScrollService {
  constructor() {
    const document = inject(DOCUMENT);
    const destroyRef = inject(DestroyRef);
    const scrollRestoration = inject(ScrollRestorationService);

    afterNextRender(() => {
      gsap.registerPlugin(ScrollTrigger);
      if (ScrollTrigger.isTouch === 1) return;

      gsap.registerPlugin(ScrollSmoother);
      ScrollTrigger.clearScrollMemory('manual');

      const navbar = document.querySelector<HTMLElement>('nav-bar');
      const media = gsap.matchMedia();

      media.add('(prefers-reduced-motion: no-preference)', () => {
        const syncNavbar = (smoother: ScrollSmoother) => {
          if (!navbar) return;
          navbar.style.transform = navbar.dataset['navPosition'] === 'absolute'
            ? `translateY(${-smoother.scrollTop()}px)`
            : '';
        };

        const smoother = ScrollSmoother.create({
          wrapper: '#smooth-wrapper',
          content: '#smooth-content',
          smooth: 1.5,
          onUpdate: syncNavbar,
        });

        if (!smoother.smooth()) return;

        const disconnect = scrollRestoration.connect(smoother, () => syncNavbar(smoother));
        if (!navbar) return disconnect;

        // The navbar can switch position even when scrolling has stopped.
        const observer = new MutationObserver(() => syncNavbar(smoother));
        observer.observe(navbar, { attributeFilter: ['data-nav-position'] });

        navbar.setAttribute('data-sync-scroll', '');
        syncNavbar(smoother);

        return () => {
          disconnect();
          observer.disconnect();
          navbar.removeAttribute('data-sync-scroll');
          navbar.style.removeProperty('transform');
        };
      });

      destroyRef.onDestroy(() => media.revert());
    });
  }
}
