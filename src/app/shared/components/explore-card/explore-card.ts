import { Component, input } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { PhotoStack } from '../photo-stack/photo-stack';
import { ProfileCard } from '../profile-card/profile-card';
import { ButtonDirective } from '../../directives/button.directive';
import { Icon } from '../icon/icon';
import { PhotographerExplore } from '../../../webservices/photographer-service';

@Component({
  imports: [Icon, NgOptimizedImage, PhotoStack, ProfileCard, ButtonDirective],
  selector: 'explore-card',
  styleUrl: './explore-card.css',
  templateUrl: './explore-card.html',
})
export class ExploreCard {
  data = input.required<PhotographerExplore>()
  currentCardIndex = input<number>(0);

}
