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
