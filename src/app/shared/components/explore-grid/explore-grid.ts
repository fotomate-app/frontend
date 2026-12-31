import { Component, input } from '@angular/core';
import { PhotographerExplore } from '../../../webservices/photographer-service';
import { ExploreCard } from './explore-card/explore-card';

@Component({
  imports: [ExploreCard],
  selector: 'explore-grid',
  styleUrl: './explore-grid.css',
  templateUrl: './explore-grid.html',
})
export class ExploreGrid {
  readonly photographers = input.required<readonly PhotographerExplore[]>();
}
