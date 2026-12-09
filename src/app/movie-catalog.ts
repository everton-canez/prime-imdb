import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

export interface Movie {
  id: number;
  title: string;
  originalTitle: string;
  rating: number;
  posterPath: string | null;
  availabilityTypes: MovieAvailabilityType[];
}

export type MovieAvailabilityType = 'flatrate' | 'rent' | 'buy';

@Injectable({ providedIn: 'root' })
export class MovieCatalog {
  private readonly http = inject(HttpClient);

  getMovies(rating: number): Observable<Movie[]> {
    return this.http
      .get<unknown>('/api/movies', { params: { rating: String(rating) } })
      .pipe(map(parseMovies));
  }

  searchMovies(query: string): Observable<Movie[]> {
    return this.http
      .get<unknown>('/api/movies/search', { params: { query } })
      .pipe(map(parseMovies));
  }
}

function parseMovies(value: unknown): Movie[] {
  if (!Array.isArray(value) || !value.every(isMovie)) {
    throw new TypeError('The movie catalog response has an invalid format.');
  }

  return value;
}

function isMovie(value: unknown): value is Movie {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'number' &&
    'title' in value &&
    typeof value.title === 'string' &&
    'originalTitle' in value &&
    typeof value.originalTitle === 'string' &&
    'rating' in value &&
    typeof value.rating === 'number' &&
    'posterPath' in value &&
    (typeof value.posterPath === 'string' || value.posterPath === null) &&
    'availabilityTypes' in value &&
    Array.isArray(value.availabilityTypes) &&
    value.availabilityTypes.length > 0 &&
    value.availabilityTypes.every(isMovieAvailabilityType)
  );
}

function isMovieAvailabilityType(value: unknown): value is MovieAvailabilityType {
  return value === 'flatrate' || value === 'rent' || value === 'buy';
}
