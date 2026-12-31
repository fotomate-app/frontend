import { Component, input } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { Button } from '../../../basics/button/button';
import { PhotographerSummary } from '../../../../../webservices/photographer-service';
import { SpriteSvgIcon } from '../../../basics/sprite-svg-icon/sprite-svg-icon';

@Component({
  imports: [SpriteSvgIcon, NgOptimizedImage, Button],
  selector: 'profile-card',
  styleUrl: './profile-card.css',
  templateUrl: './profile-card.html',
})
export class ProfileCard {
  data = input.required<PhotographerSummary>();
}
