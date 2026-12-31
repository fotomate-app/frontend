import { Component } from '@angular/core';
import { SearchCard } from './search-card/search-card';

@Component({
  imports: [SearchCard],
  selector: 'search-grid',
  styleUrl: './search-grid.css',
  templateUrl: './search-grid.html',
})
export class SearchGrid {

  cards = Array.from({ length: 10 })

}
