import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SearchService } from './search-service';

it('keeps searches independent while reacting to their input signals', () => {
  const service = TestBed.inject(SearchService);
  const createSource = () => ({
    query: signal(''),
    history: signal(['Portrait']),
    featured: signal(['Sport']),
    remoteMatches: signal<string[]>([]),
  });
  const source = createSource();
  const first = service.createSearch(source);
  const second = service.createSearch(createSource());

  source.query.set('or');
  first.removeFromHistory('Portrait');
  source.remoteMatches.set(['Or']);

  expect(first.isEmptyQuery()).toBe(false);
  expect(first.results()).toEqual([
    { text: 'Or', fromHistory: false },
    { text: 'Sport', fromHistory: false },
  ]);
  expect(second.isEmptyQuery()).toBe(true);
  expect(second.results()[0]).toEqual({ text: 'Portrait', fromHistory: true });
});
