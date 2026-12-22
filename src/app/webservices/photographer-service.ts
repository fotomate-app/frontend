import { Service } from '@angular/core';
import { BehaviorSubject, map, Observable, tap, timer } from 'rxjs';
import { mockPhotographers } from './photographers.mock';

export interface PhotoPreview {
  id: string;
  url: string;
  alt: string;
}

export interface PhotographerSummary {
  id: string;
  name: string;
  avatarURL: string;
  location: string;
  verified: boolean;
  bio: string;
}

export interface PhotographerProfile extends PhotographerSummary {
  specialties: string[];
  yearsOfExperience: number;
  startingPrice: number;
  rating: number;
  reviewCount: number;
}

export interface PhotographerExplore extends PhotographerSummary {
  featuredPhotos: PhotoPreview[];
}

@Service()
export class PhotographerService {
  private readonly photographersSubject = new BehaviorSubject<PhotographerExplore[]>([]);
  readonly photographers$ = this.photographersSubject.asObservable();

  getExplorePhotographers(): Observable<PhotographerExplore[]> {
    return timer(400).pipe(
      map(() => structuredClone(mockPhotographers)),
      tap((photographers) => this.photographersSubject.next(photographers)),
    );
  }
}
