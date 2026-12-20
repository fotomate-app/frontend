import { Component, input } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { PhotoStack } from '../photo-stack/photo-stack';
import { ProfileCard } from '../profile-card/profile-card';
import { ButtonDirective } from '../../directives/button.directive';
import { Icon } from '../icon/icon';

@Component({
  imports: [Icon, NgOptimizedImage, PhotoStack, ProfileCard, ButtonDirective],
  selector: 'explore-card',
  styleUrl: './explore-card.css',
  templateUrl: './explore-card.html',
})
export class ExploreCard {
  photoURLs = input.required<string[]>();
  currentCardIndex = input<number>(0);
  profileData = input.required<ProfileData>();
}

export interface ProfileData {
  verified: boolean
  location: string
  avatarURL: string
  name: string
  bio: string
}
