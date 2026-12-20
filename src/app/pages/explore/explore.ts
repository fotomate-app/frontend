import { afterNextRender, Component, DestroyRef, ElementRef, inject, viewChild } from '@angular/core';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ExploreCard, ProfileData } from '../../shared/components/explore-card/explore-card';
import { ButtonDirective } from '../../shared/directives/button.directive';
import { defaultState, injectNavBarState } from '../../shared/components/nav-bar/nav-bar';
import { Icon } from '../../shared/components/icon/icon';

@Component({
  imports: [Icon, ExploreCard, ButtonDirective],
  selector: 'app-explore',
  styleUrl: './explore.css',
  templateUrl: './explore.html',
})
export class Explore {
  private readonly navBarState = injectNavBarState();
  private readonly optionsBar = viewChild.required<ElementRef<HTMLElement>>('optionsBar');
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => {
      this.navBarState.set({
        ...defaultState,
        position: 'fixed',
        appearance: 'solid',
        backgroundColor: 'var(--color-canvas)',
      });

      this.pinOptionsBar();
    });
  }

  data: ProfileData = {
    verified: true,
    avatarURL: 'https://images.pexels.com/photos/14817520/pexels-photo-14817520.jpeg?auto=compress&cs=tinysrgb&w=150',
    name: 'Anthony Richardson',
    location: 'Paris, France',
    bio: 'I help you celebrate your precious moments with a unique signature.\n\nFeel free to dive into my portfolio.',
  };

  photoURLs = [
    'https://images.pexels.com/photos/31261862/pexels-photo-31261862.jpeg?auto=compress&cs=tinysrgb&w=1200',
    'https://images.pexels.com/photos/28871475/pexels-photo-28871475.jpeg?auto=compress&cs=tinysrgb&w=1200',
    'https://images.pexels.com/photos/3754270/pexels-photo-3754270.jpeg?auto=compress&cs=tinysrgb&w=1200',
  ];

  private pinOptionsBar(): void {
    const bar = this.optionsBar().nativeElement;
    if (ScrollTrigger.isTouch === 1) {
      bar.classList.add('sticky-options');
      return;
    }

    const pin = ScrollTrigger.create({
      pin: bar,
      pinSpacing: false,
      start: 0,
      end: 'max',
    });

    this.destroyRef.onDestroy(() => pin.kill());
  }
}
