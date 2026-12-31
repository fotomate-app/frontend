import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { SearchEngine } from '../../shared/components/search-engine/search-engine';
import { Button } from '../../shared/components/basics/button/button';
import { NgOptimizedImage } from '@angular/common';
import { gsap } from 'gsap';
import { HomeNavBar } from './home-nav-bar';
import { animateHero, animateGallery } from './home-animations';
import { SpriteSvgIcon } from '../../shared/components/basics/sprite-svg-icon/sprite-svg-icon';

function image(path: string, center = false) {
  const url = `https://images.pexels.com/photos/${path}?auto=compress&cs=tinysrgb&w=`;
  const widths = center ? [640, 800, 960, 1200] : [640, 800, 960];

  return {
    src: url + (center ? 1200 : 960),
    sizes: center ? '100vw' : '50vw',
    srcset: widths.map((width) => `${url}${width} ${width}w`).join(', '),
  };
}

@Component({
  imports: [SpriteSvgIcon, SearchEngine, Button, NgOptimizedImage, RouterLink],
  providers: [HomeNavBar],
  selector: 'home',
  styleUrl: './home.css',
  templateUrl: './home.html',
})
export class Home {
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly galleryPhotos = [
    image('32603009/pexels-photo-32603009.jpeg'),
    image('11808132/pexels-photo-11808132.png'),
    image('6542060/pexels-photo-6542060.jpeg'),
    image('12286955/pexels-photo-12286955.jpeg', true),
    image('26976587/pexels-photo-26976587.jpeg'),
    image('20788959/pexels-photo-20788959.jpeg'),
    image('4996857/pexels-photo-4996857.jpeg'),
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
