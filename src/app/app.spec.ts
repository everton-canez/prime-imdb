import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { App } from './app';

async function waitForResourceDebounce(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 400));
}

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  it('loads movies whose ratings round to the selected slider value', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const httpTesting = TestBed.inject(HttpTestingController);
    const compiled = fixture.nativeElement as HTMLElement;

    await waitForResourceDebounce();
    httpTesting
      .expectOne((request) => request.url === '/api/movies' && request.params.get('rating') === '8')
      .flush([
        {
          id: 1,
          title: 'Below eight title',
          originalTitle: 'Below eight title',
          rating: 7.94,
          posterPath: null,
          availabilityTypes: ['flatrate'],
        },
        {
          id: 2,
          title: 'Eight point zero title',
          originalTitle: 'Eight point zero title',
          rating: 7.95,
          posterPath: null,
          availabilityTypes: ['rent'],
        },
        {
          id: 3,
          title: 'Eight point zero four title',
          originalTitle: 'Eight point zero four title',
          rating: 8.04,
          posterPath: null,
          availabilityTypes: ['buy'],
        },
        {
          id: 4,
          title: 'Above eight title',
          originalTitle: 'Above eight title',
          rating: 8.05,
          posterPath: '/high.jpg',
          availabilityTypes: ['flatrate', 'rent', 'buy'],
        },
      ]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(compiled.querySelectorAll('.movie-card')).toHaveLength(2);
    const availabilityLabels = [...compiled.querySelectorAll('.movie-availability')].map(
      (element) => element.textContent?.trim(),
    );
    expect(availabilityLabels).toContain('Rent');
    expect(availabilityLabels).toContain('Buy');

    const ratingFilter = compiled.querySelector('#rating-filter') as HTMLInputElement;
    ratingFilter.value = '6.9';
    ratingFilter.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await waitForResourceDebounce();
    httpTesting
      .expectOne(
        (request) => request.url === '/api/movies' && request.params.get('rating') === '6.9',
      )
      .flush([
        {
          id: 2,
          title: 'Below six point nine title',
          originalTitle: 'Below six point nine title',
          rating: 6.84,
          posterPath: null,
          availabilityTypes: ['flatrate'],
        },
        {
          id: 1,
          title: 'Six point eight five title',
          originalTitle: 'Six point eight five title',
          rating: 6.85,
          posterPath: null,
          availabilityTypes: ['rent'],
        },
        {
          id: 3,
          title: 'Six point nine four title',
          originalTitle: 'Six point nine four title',
          rating: 6.94,
          posterPath: null,
          availabilityTypes: ['buy'],
        },
        {
          id: 4,
          title: 'Above six point nine title',
          originalTitle: 'Above six point nine title',
          rating: 6.95,
          posterPath: null,
          availabilityTypes: ['flatrate', 'rent'],
        },
      ]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(compiled.querySelectorAll('.movie-card')).toHaveLength(2);

    ratingFilter.value = '9';
    ratingFilter.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await waitForResourceDebounce();
    httpTesting
      .expectOne((request) => request.url === '/api/movies' && request.params.get('rating') === '9')
      .flush([
        {
          id: 1,
          title: 'Eight point nine nine title',
          originalTitle: 'Eight point nine nine title',
          rating: 8.99,
          posterPath: null,
          availabilityTypes: ['flatrate'],
        },
        {
          id: 2,
          title: 'Nine point zero four title',
          originalTitle: 'Nine point zero four title',
          rating: 9.04,
          posterPath: null,
          availabilityTypes: ['rent'],
        },
        {
          id: 3,
          title: 'Above nine title',
          originalTitle: 'Above nine title',
          rating: 9.05,
          posterPath: null,
          availabilityTypes: ['buy'],
        },
        {
          id: 4,
          title: 'Nine point one title',
          originalTitle: 'Nine point one title',
          rating: 9.1,
          posterPath: '/high.jpg',
          availabilityTypes: ['flatrate', 'buy'],
        },
      ]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(compiled.querySelectorAll('.movie-card')).toHaveLength(2);
  });

  it('moves the slider to the first partial-title search match', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const httpTesting = TestBed.inject(HttpTestingController);
    const compiled = fixture.nativeElement as HTMLElement;

    await waitForResourceDebounce();
    httpTesting
      .expectOne((request) => request.url === '/api/movies' && request.params.get('rating') === '8')
      .flush([]);
    await fixture.whenStable();
    fixture.detectChanges();

    const searchInput = compiled.querySelector('#title-search') as HTMLInputElement;
    searchInput.value = 'AMEL';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await waitForResourceDebounce();
    httpTesting
      .expectOne(
        (request) => request.url === '/api/movies/search' && request.params.get('query') === 'AMEL',
      )
      .flush([
        {
          id: 1,
          title: 'Amélie',
          originalTitle: 'Amélie',
          rating: 7.5,
          posterPath: null,
          availabilityTypes: ['rent'],
        },
      ]);
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    expect(fixture.componentInstance.selectedRating()).toBe(7.5);
    expect((compiled.querySelector('#rating-filter') as HTMLInputElement).value).toBe('7.5');

    await waitForResourceDebounce();
    httpTesting
      .expectOne(
        (request) => request.url === '/api/movies' && request.params.get('rating') === '7.5',
      )
      .flush([
        {
          id: 1,
          title: 'Amélie',
          originalTitle: 'Amélie',
          rating: 7.5,
          posterPath: null,
          availabilityTypes: ['rent'],
        },
      ]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(compiled.querySelectorAll('.movie-card')).toHaveLength(1);

    searchInput.value = 'hidden';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await waitForResourceDebounce();
    httpTesting
      .expectOne(
        (request) =>
          request.url === '/api/movies/search' && request.params.get('query') === 'hidden',
      )
      .flush([
        {
          id: 2,
          title: 'Hidden Figures',
          originalTitle: 'Hidden Figures',
          rating: 5.2,
          posterPath: '/hidden.jpg',
          availabilityTypes: ['buy'],
        },
      ]);
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    expect(fixture.componentInstance.selectedRating()).toBe(5.2);
    expect((compiled.querySelector('#rating-filter') as HTMLInputElement).value).toBe('5.2');

    await waitForResourceDebounce();
    httpTesting
      .expectOne(
        (request) => request.url === '/api/movies' && request.params.get('rating') === '5.2',
      )
      .flush([
        {
          id: 2,
          title: 'Hidden Figures',
          originalTitle: 'Hidden Figures',
          rating: 5.2,
          posterPath: '/hidden.jpg',
          availabilityTypes: ['buy'],
        },
      ]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(compiled.querySelectorAll('.movie-card')).toHaveLength(1);
    expect(compiled.querySelector('.movie-card h3')?.textContent).toContain('Hidden Figures');
  });

  it('shows an error when the catalog API is unavailable', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const httpTesting = TestBed.inject(HttpTestingController);

    await waitForResourceDebounce();
    httpTesting
      .expectOne((request) => request.url === '/api/movies' && request.params.get('rating') === '8')
      .flush(
        { error: 'TMDB_API_READ_ACCESS_TOKEN is not configured.' },
        { status: 503, statusText: 'Service Unavailable' },
      );
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'TMDB_API_READ_ACCESS_TOKEN is not configured.',
    );
  });
});
