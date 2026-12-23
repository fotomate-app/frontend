import { computed, Service, Signal, WritableSignal } from '@angular/core';

export const mockFeatured = ['wedding', 'portrait', 'food', 'editorial', 'natural light'];
export const mockHistory = ['polaroid', 'martin caza', 'portrait'];

interface SearchSource {
  query: Signal<string>;
  history: WritableSignal<string[]>;
  featured: Signal<string[]>;
  remoteMatches: Signal<string[]>;
}

@Service()
export class SearchService {
  private readonly maxVisibleResults = 5;
  private readonly maxHistoryResults = 2;

  createSearch(source: SearchSource) {
    const isEmptyQuery = computed(() => source.query() === '');
    const results = computed(() =>
      isEmptyQuery()
        ? this.getDefaultResults(source, this.maxVisibleResults)
        : this.getFilteredResults(source, this.maxVisibleResults),
    );

    const removeFromHistory = (query: string) => {
      source.history.update((queries) => queries.filter((item) => item !== query));
    };

    return { isEmptyQuery, results, removeFromHistory };
  }

  private getDefaultResults(source: SearchSource, limit: number) {
    const history = [...new Set(source.history())].slice(0, this.maxHistoryResults);
    const results = new Set([...history, ...source.featured(), ...mockFeatured]);

    return [...results].slice(0, limit).map((text) => ({
      text,
      fromHistory: history.includes(text),
    }));
  }

  private getFilteredResults(source: SearchSource, limit: number) {
    const query = source.query().toLowerCase();
    const history = new Set(source.history());
    const candidates = new Set([...history, ...source.featured(), ...source.remoteMatches()]);

    // Stable sorting preserves recency and source order for equal scores.
    const ranked = [...candidates]
      .map((text) => ({ text, score: this.getMatchScore(text, query) }))
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score);

    const recent = ranked.filter(({ text }) => history.has(text)).slice(0, this.maxHistoryResults);
    const others = ranked.filter(({ text }) => !history.has(text));

    return [...recent, ...others].slice(0, limit).map(({ text }) => ({
      text,
      fromHistory: history.has(text),
    }));
  }

  private getMatchScore(text: string, query: string): number {
    const value = text.toLowerCase();
    if (value === query) return 4;
    if (value.startsWith(query)) return 3;
    if (value.includes(` ${query}`)) return 2;
    return value.includes(query) ? 1 : 0;
  }
}
