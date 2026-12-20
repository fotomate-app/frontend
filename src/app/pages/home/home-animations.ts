import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { Flip } from 'gsap/Flip';
import { noop } from 'rxjs';

gsap.registerPlugin(ScrollTrigger, SplitText, Flip);

export function animateHero(): void {
  const split = SplitText.create('.hero .motto', { type: 'words' });

  gsap
    .timeline()
    .from(split.words, {
      x: 100,
      opacity: 0,
      duration: 1,
      ease: 'sine.out',
      stagger: 0.2,
      onComplete: () => split.revert(),
    })
    .fromTo(
      '.hero .hero-collage img',
      { scale: 0.8, opacity: 0 },
      { scale: 1, opacity: 1, duration: 2, stagger: 0.2 },
      0,
    );
}

export function animateGallery(host: HTMLElement): (() => void) {
  const view = host.ownerDocument.defaultView;
  const gallery = host.querySelector<HTMLElement>('.gallery');
  const wrapper = gallery?.parentElement;

  if (!view || !gallery || !wrapper || view.matchMedia('(prefers-reduced-motion: reduce)').matches)
    return noop;

  const items = gallery.querySelectorAll<HTMLElement>('.gallery-item');

  let flipCtx: gsap.Context | undefined;

  const createGalleryTween = () => {
    flipCtx?.revert();

    flipCtx = gsap.context(() => {
      gallery.classList.add('gallery--expanded');
      const finalState = Flip.getState(items);
      gallery.classList.remove('gallery--expanded');

      const flip = Flip.to(finalState, {
        simple: true,
        ease: 'expoScale(1, 5)',
      });

      ScrollTrigger.create({
        animation: flip,
        trigger: gallery,
        start: 'center center',
        end: '+=100%',
        scrub: true,
        pin: wrapper,
      });

      return () => gsap.set(items, { clearProps: 'all' });
    }, gallery);
  };

  createGalleryTween();

  let width = view.innerWidth;
  const onResize = () => {
    // Mobile browser chrome changes the viewport height while scrolling.
    if (ScrollTrigger.isTouch === 1 && width === view.innerWidth) return;
    width = view.innerWidth;
    createGalleryTween();
  };

  view.addEventListener('resize', onResize);
  return () => {
    view.removeEventListener('resize', onResize);
    flipCtx?.revert();
  };
}


export function setupSectionAnimations(host: HTMLElement) {
  if (host.querySelector('.spotlight-panel')) {
    const spotlightPanels = gsap.utils.toArray<HTMLElement>('.spotlight-panel');

    const scrollPixelsPerPanel = 800;
    const horizontalScrollDistance = scrollPixelsPerPanel * (spotlightPanels.length - 1);

    gsap.set('.spotlight-wrapper', { paddingBottom: horizontalScrollDistance });

    const spotlightAnimation = gsap.to(spotlightPanels, {
      ease: 'none',
      xPercent: -100 * (spotlightPanels.length - 1),
    });

    const snapOptions: ScrollTrigger.SnapVars = {
      inertia: false,
      snapTo: (progress, trigger) => {
        const intervals = spotlightPanels.length - 1;
        const panelPosition = (trigger?.progress ?? progress) * intervals;
        const panelIndex =
          trigger?.direction === -1
            ? Math.ceil(panelPosition - 0.5)
            : Math.floor(panelPosition + 0.5);

        return panelIndex / intervals;
      },
    };

    ScrollTrigger.create({
      trigger: '.spotlight-wrapper',
      start: 'top top',
      end: `+=${horizontalScrollDistance}`,
      scrub: 2,
      snap: snapOptions,
      animation: spotlightAnimation,
    });

    ScrollTrigger.create({
      trigger: '.spotlight',
      start: 'top top',
      endTrigger: '.scroll-section',
      end: 'top top',
      pin: true,
      pinSpacing: false,
    });

    const animationForPanelElement = gsap.from('.spotlight p', {
      scale: 1.5,
    });

    ScrollTrigger.create({
      trigger: '.spotlight #one',
      animation: animationForPanelElement,
      containerAnimation: spotlightAnimation,
      start: 'left right',
      end: 'right left',
      markers: false,
      scrub: true,
      once: true,
    });
  }

  if (host.querySelector('.content-wrapper')) {
    ScrollTrigger.create({
      trigger: '.content',
      endTrigger: '.content-wrapper',
      pin: true,
      start: 'top top',
      end: 'bottom bottom',
      pinSpacing: false,
    });
  }
}
