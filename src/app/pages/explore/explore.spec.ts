import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ROUTER_OUTLET_DATA } from '@angular/router';
import { BehaviorSubject, EMPTY } from 'rxjs';
import { defaultState, minimalState, NavBarState } from '../../shared/components/nav-bar/nav-bar';
import { PhotographerExplore, PhotographerService } from '../../webservices/photographer-service';
import { mockPhotographers } from '../../webservices/photographers.mock';
import { Explore } from './explore';

it('restores a visible default navbar after leaving the Home immersion section', async () => {
  const navBarState = signal<NavBarState>({
    ...minimalState,
    position: 'fixed',
    appearance: 'glass',
    isHidden: true,
  });
  TestBed.configureTestingModule({
    providers: [
      { provide: ROUTER_OUTLET_DATA, useValue: signal({ navBarState }) },
      {
        provide: PhotographerService,
        useValue: {
          photographers$: new BehaviorSubject<PhotographerExplore[]>([]),
          getExplorePhotographers: () => EMPTY,
        },
      },
    ],
  });

  const fixture = TestBed.createComponent(Explore);
  await fixture.whenStable();
  expect(navBarState()).toEqual({ ...defaultState, position: 'fixed' });
});

it.each([1, 2, 4, 5])('renders %i photographers and prioritizes their initial photos', async count => {
  const photographers = new BehaviorSubject<PhotographerExplore[]>([]);
  TestBed.configureTestingModule({
    providers: [
      { provide: ROUTER_OUTLET_DATA, useValue: signal({ navBarState: signal(defaultState) }) },
      {
        provide: PhotographerService,
        useValue: {
          photographers$: photographers.asObservable(),
          getExplorePhotographers: () => EMPTY,
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(Explore);
  const root = fixture.nativeElement as HTMLElement;
  await fixture.whenStable();
  expect(root.querySelectorAll('explore-card')).toHaveLength(0);

  const results = mockPhotographers.slice(0, count);
  photographers.next(results);
  await fixture.whenStable();

  const cards = root.querySelectorAll('explore-card');
  expect(cards).toHaveLength(count);
  cards.forEach((card, index) => {
    const photographer = results[index];
    expect(card.textContent).toContain(photographer.name);
    const images = card.querySelectorAll('photo-stack img');
    expect(images[0].getAttribute('alt')).toBe(photographer.featuredPhotos[0].alt);
    expect(card.querySelectorAll('photo-stack img[fetchpriority="high"]')).toHaveLength(3);
    images.forEach((image, i) => {
      expect(image.getAttribute('loading')).toBe(i < 3 ? 'eager' : 'lazy');
    });
  });
});
