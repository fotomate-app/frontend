import { Component, input } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { ButtonDirective } from '../../directives/button.directive';
import { PhotographerSummary } from '../../../webservices/photographer-service';
import { Icon } from '../icon/icon';

@Component({
  imports: [Icon, NgOptimizedImage, ButtonDirective],
  selector: 'profile-card',
  styleUrl: './profile-card.css',
  templateUrl: './profile-card.html',
})
export class ProfileCard {
  data = input.required<PhotographerSummary>();
}
