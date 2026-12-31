import { Component, input } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { PhotoStack } from './photo-stack/photo-stack';
import { ProfileCard } from './profile-card/profile-card';
import { Button } from '../../basics/button/button';
import { SpriteSvgIcon } from '../../basics/sprite-svg-icon/sprite-svg-icon';
import { PhotographerExplore } from '../../../../webservices/photographer-service';

@Component({
  imports: [SpriteSvgIcon, NgOptimizedImage, PhotoStack, ProfileCard, Button],
  selector: 'explore-card',
  styleUrl: './explore-card.css',
  templateUrl: './explore-card.html',
})
export class ExploreCard {
  data = input.required<PhotographerExplore>()
  currentCardIndex = input<number>(0);
}
