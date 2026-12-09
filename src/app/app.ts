import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { of, switchMap, timer } from 'rxjs';
import { Movie, MovieAvailabilityType, MovieCatalog } from './movie-catalog';

@Component({
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  private readonly movieCatalog = inject(MovieCatalog);

  readonly availabilityLabels: Record<MovieAvailabilityType, string> = {
    flatrate: 'Included with Prime',
    rent: 'Rent',
    buy: 'Buy',
  };
  readonly searchTerm = signal('');
  readonly remoteSearch = rxResource<Movie[], { query: string }>({
    params: () => ({ query: this.searchTerm().trim() }),
    stream: ({ params }) =>
      params.query.length < 2
        ? of([])
        : timer(200).pipe(switchMap(() => this.movieCatalog.searchMovies(params.query))),
    defaultValue: [],
  });
  private readonly searchRatingMatch = computed(() => {
    const query = normalizeSearch(this.searchTerm().trim());
    if (
      query.length < 2 ||
      this.remoteSearch.isLoading() ||
      this.remoteSearch.error() != null ||
      !this.remoteSearch.hasValue()
    ) {
      return null;
    }

    const movie = this.remoteSearch
      .value()
      .find(
        (candidate) =>
          normalizeSearch(candidate.title).includes(query) ||
          normalizeSearch(candidate.originalTitle).includes(query),
      );

    return movie ? { movieId: movie.id, rating: roundRating(movie.rating) } : null;
  });
  readonly selectedRating = linkedSignal<{ movieId: number; rating: number } | null, number>({
    source: () => this.searchRatingMatch(),
    computation: (match, previous) => match?.rating ?? previous?.value ?? 8,
  });
  readonly catalog = rxResource<Movie[], { rating: number }>({
    params: () => ({ rating: this.selectedRating() }),
    stream: ({ params }) =>
      timer(200).pipe(switchMap(() => this.movieCatalog.getMovies(params.rating))),
    defaultValue: [],
  });
  readonly loading = this.catalog.isLoading;
  readonly searching = computed(
    () => this.searchTerm().trim().length >= 2 && this.remoteSearch.isLoading(),
  );
  readonly catalogError = computed(() => {
    const error = this.catalog.error();
    return error == null ? null : this.getErrorMessage(error);
  });
  readonly searchError = computed(() => {
    if (this.searchTerm().trim().length < 2) {
      return null;
    }

    const error = this.remoteSearch.error();
    return error == null ? null : this.getErrorMessage(error);
  });
  readonly filteredMovies = computed(() => {
    const selectedRating = this.selectedRating();
    const searchTerm = normalizeSearch(this.searchTerm().trim());
    const movies = new Map<number, Movie>();

    if (this.catalog.hasValue()) {
      for (const movie of this.catalog.value()) {
        movies.set(movie.id, movie);
      }
    }

    if (searchTerm.length >= 2 && this.remoteSearch.hasValue()) {
      for (const movie of this.remoteSearch.value()) {
        movies.set(movie.id, movie);
      }
    }

    return [...movies.values()].filter(
      (movie) =>
        roundRating(movie.rating) === selectedRating &&
        (normalizeSearch(movie.title).includes(searchTerm) ||
          normalizeSearch(movie.originalTitle).includes(searchTerm)),
    );
  });

  setSelectedRating(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.selectedRating.set(Number(target.value));
    }
  }

  setSearchTerm(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.searchTerm.set(target.value);
    }
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.error === 'string') {
      return error.error.error;
    }

    return 'Could not load the movie catalog. Please try again later.';
  }
}

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase();
}

function roundRating(rating: number): number {
  return Math.round(rating * 10) / 10;
}
