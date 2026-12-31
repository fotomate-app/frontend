import { Component } from '@angular/core';
import { PhotographerSearch } from '../../../../webservices/photographer-service';

@Component({
  imports: [],
  selector: 'search-card',
  styleUrl: './search-card.css',
  templateUrl: './search-card.html',
})
export class SearchCard {
  photographer: PhotographerSearch = {
    id: '',
    bio: '',
    avatarURL: '',
    reviewCount: 0,
    verified: false,
    yearsOfExperience: 0,
    location: 'Paris',
    name: 'Hans Colman',
    featuredPhoto: {
      url: 'https://images.pexels.com/photos/5480694/pexels-photo-5480694.jpeg',
      alt: 'alt text',
      id: '123456',
    },
  };
}
