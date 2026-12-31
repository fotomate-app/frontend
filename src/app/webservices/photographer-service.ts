import { Service } from '@angular/core';
import { BehaviorSubject, Observable, of, tap } from 'rxjs';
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

export interface PhotographerSearch extends PhotographerSummary {
  yearsOfExperience: number;
  reviewCount: number;
  featuredPhoto: PhotoPreview | null;
}

@Service()
export class PhotographerService {
  private readonly photographersSubject = new BehaviorSubject<PhotographerExplore[]>([]);
  readonly photographers$ = this.photographersSubject.asObservable();

  getExplorePhotographers(): Observable<PhotographerExplore[]> {
    return of(structuredClone(mockPhotographers)).pipe(
      tap((photographers) => this.photographersSubject.next(photographers)),
    );
  }
}
