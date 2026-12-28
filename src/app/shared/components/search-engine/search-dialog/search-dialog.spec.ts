import { TestBed } from '@angular/core/testing';
import { SearchDialog } from './search-dialog';

it('renders two past queries at most and fills the remaining slots with suggestions', () => {
  const fixture = TestBed.createComponent(SearchDialog);
  fixture.componentRef.setInput('history', ['A', 'B', 'D']);
  fixture.componentRef.setInput('featured', ['D', 'E', 'F', 'G', 'H']);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  expect(Array.from(host.querySelectorAll('[role="grid"] [role="row"]'), item => item.textContent?.trim()))
    .toEqual(['A', 'B', 'D', 'E', 'F']);

  expect(Array.from(host.querySelectorAll('[role="grid"] [role="row"] > div:first-child svg use'), icon => icon.getAttribute('href')))
    .toEqual(['sprite.svg#history', 'sprite.svg#history', 'sprite.svg#magnifier', 'sprite.svg#magnifier', 'sprite.svg#magnifier']);

  fixture.componentRef.setInput('history', []);
  expect(fixture.componentInstance.results().map(result => result.text)).toEqual(['D', 'E', 'F', 'G', 'H']);
  fixture.componentRef.setInput('featured', []);
  expect(fixture.componentInstance.results()).toHaveLength(5);
});

it('limits history to the two most recent ties and preserves remote order', () => {
  const fixture = TestBed.createComponent(SearchDialog);
  fixture.componentInstance.query.set('x');
  expect(fixture.componentInstance.results()).toEqual([]);
  fixture.componentRef.setInput('history', ['xa', 'xb', 'xc']);
  fixture.componentRef.setInput('remoteMatches', ['xd', 'xe', 'xf', 'xg', 'xc', 'xa']);
  expect(fixture.componentInstance.results().map(result => result.fromHistory))
    .toEqual([true, true, false, false, false]);
  expect(fixture.componentInstance.results().map(result => result.text)).toEqual(['xa', 'xb', 'xd', 'xe', 'xf']);
});

it('only offers removal for history entries and keeps matching suggestions', () => {
  const fixture = TestBed.createComponent(SearchDialog);
  fixture.componentRef.setInput('history', ['Paris']);
  fixture.componentRef.setInput('featured', ['Paris', 'Lyon', 'Nice', 'Brest', 'Tours']);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const buttons = host.querySelectorAll<HTMLButtonElement>('[role="grid"] button[aria-label^="Remove "]');
  expect(buttons).toHaveLength(1);
  expect(buttons[0].getAttribute('aria-label')).toBe('Remove Paris from search history');
  buttons[0].click();
  fixture.detectChanges();
  expect(fixture.componentInstance.history()).toEqual([]);
  expect(host.querySelector('[role="grid"] button[aria-label^="Remove "]')).toBeNull();
  expect(host.querySelector('[role="row"]')?.textContent.trim()).toBe('Paris');
  expect(host.querySelector('[role="row"] use')?.getAttribute('href')).toBe('sprite.svg#magnifier');
});

it('shows portrait only once when removing polaroid moves it into visible history', () => {
  const fixture = TestBed.createComponent(SearchDialog);
  fixture.componentInstance.removeFromHistory('polaroid');
  expect(fixture.componentInstance.results()).toEqual([
    { text: 'martin caza', fromHistory: true },
    { text: 'portrait', fromHistory: true },
    { text: 'wedding', fromHistory: false },
    { text: 'food', fromHistory: false },
    { text: 'editorial', fromHistory: false },
  ]);
});

it('matches partial input in history and suggestions even without external matches', () => {
  const fixture = TestBed.createComponent(SearchDialog);
  fixture.componentRef.setInput('history', ['Paris', 'Lyon', 'Portrait']);
  fixture.componentRef.setInput('featured', ['Portrait', 'Sport', 'Wedding']);
  fixture.componentInstance.query.set('OR');
  expect(fixture.componentInstance.results()).toEqual([
    { text: 'Portrait', fromHistory: true },
    { text: 'Sport', fromHistory: false },
  ]);

  fixture.componentRef.setInput('remoteMatches', ['Sport', 'Corporate', 'Portrait']);
  expect(fixture.componentInstance.results().map(result => result.text))
    .toEqual(['Portrait', 'Sport', 'Corporate']);
});

it('ranks history separately and lets an exact remote match outrank featured prefixes', () => {
  const fixture = TestBed.createComponent(SearchDialog);
  fixture.componentRef.setInput('history', ['Martin', 'Fine Art', 'Arthur']);
  fixture.componentRef.setInput('featured', ['Artistic', 'Fine Art', 'Art Basel']);
  fixture.componentRef.setInput('remoteMatches', [
    ...Array.from({ length: 50 }, (_, index) => `Artist ${index}`),
    'Artistic', 'Art',
  ]);
  fixture.componentInstance.query.set('ART');
  expect(fixture.componentInstance.results().map(result => result.text))
    .toEqual(['Arthur', 'Fine Art', 'Art', 'Artistic', 'Art Basel']);
});

it('ranks word prefixes above substrings and removes duplicate matches', () => {
  const fixture = TestBed.createComponent(SearchDialog);
  fixture.componentRef.setInput('history', []);
  fixture.componentRef.setInput('featured', ['Martin', 'Artist']);
  fixture.componentRef.setInput('remoteMatches', ['Fine Art', 'Artist', 'Art']);
  fixture.componentInstance.query.set('art');
  expect(fixture.componentInstance.results().map(result => result.text))
    .toEqual(['Art', 'Artist', 'Fine Art', 'Martin']);
});
