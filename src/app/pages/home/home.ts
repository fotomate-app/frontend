import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { SearchEngine } from '../../shared/components/search-engine/search-engine';
import { ButtonDirective } from '../../shared/directives/button.directive';
import { NgOptimizedImage } from '@angular/common';
import { gsap } from 'gsap';
import { HomeNavBar } from './home-nav-bar';
import { animateHero, animateGallery } from './home-animations';
import { Icon } from '../../shared/components/icon/icon';

function galleryPhoto(path: string, sizes = '50vw') {
  const url = `https://images.pexels.com/photos/${path}?auto=compress&cs=tinysrgb&w=`;
  const srcset = (widths: number[]) =>
    widths.map((width) => `${url}${width} ${width}w`).join(', ');

  return {
    src: `${url}1200`,
    sizes,
    mobileSrcset: srcset([240, 320, 480, 640, 800, 960, 1200]),
    desktopSrcset: srcset([480, 640, 800, 960, 1200, 1440, 1920, 2560]),
  };
}

@Component({
  imports: [Icon, SearchEngine, ButtonDirective, NgOptimizedImage, RouterLink],
  providers: [HomeNavBar],
  selector: 'home',
  styleUrl: './home.css',
  templateUrl: './home.html',
})
export class Home {
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly galleryPhotos = [
    galleryPhoto('32603009/pexels-photo-32603009.jpeg'),
    galleryPhoto('11808132/pexels-photo-11808132.png'),
    galleryPhoto('6542060/pexels-photo-6542060.jpeg'),
    galleryPhoto('7424224/pexels-photo-7424224.jpeg', '100vw'),
    galleryPhoto('26976587/pexels-photo-26976587.jpeg'),
    galleryPhoto('20788959/pexels-photo-20788959.jpeg'),
    galleryPhoto('4996857/pexels-photo-4996857.jpeg'),
  ];

  constructor() {
    inject(HomeNavBar);

    afterNextRender(() => {
      const context = gsap.context(animateHero, this.host.nativeElement);

      this.destroyRef.onDestroy(() => {
        context.revert();
      });

      const host = this.host.nativeElement;
      this.destroyRef.onDestroy(animateGallery(host));
    });
  }
}
