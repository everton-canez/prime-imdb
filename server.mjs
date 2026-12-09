import { createServer } from 'node:http';

const port = Number(process.env.API_PORT ?? 3000);
const region = process.env.TMDB_REGION ?? 'PT';
const language = 'pt-PT';
const apiBaseUrl = 'https://api.themoviedb.org';
const maxCatalogPages = 5;
const maxCatalogMovies = 100;
const maxSearchCandidates = 10;
const providerCacheDurationMs = 60 * 60 * 1000;
const availabilityTypes = ['flatrate', 'rent', 'buy'];

let cachedPrimeVideoProviders;
let providerCacheExpiresAt = 0;

function sendJson(response, status, body) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(JSON.stringify(body));
}

async function requestTmdb(path, parameters, signal) {
  const token = process.env.TMDB_API_READ_ACCESS_TOKEN;
  const url = new URL(path, apiBaseUrl);
  url.search = new URLSearchParams(parameters).toString();

  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    signal,
  });

  if (!response.ok) {
    throw new Error(`TMDb returned HTTP ${response.status} for ${path}.`);
  }

  return response.json();
}

async function getPrimeVideoProviders(signal) {
  if (cachedPrimeVideoProviders && Date.now() < providerCacheExpiresAt) {
    return cachedPrimeVideoProviders;
  }

  const providers = await requestTmdb(
    '/3/watch/providers/movie',
    {
      language,
      watch_region: region,
    },
    signal,
  );
  const primeVideoProviders = providers.results.filter((provider) =>
    /^(amazon )?(prime )?video$/i.test(provider.provider_name),
  );

  if (primeVideoProviders.length > 0) {
    cachedPrimeVideoProviders = primeVideoProviders;
    providerCacheExpiresAt = Date.now() + providerCacheDurationMs;
  }

  return primeVideoProviders;
}

function toMovie(movie, movieAvailabilityTypes) {
  return {
    id: movie.id,
    title: movie.title,
    originalTitle: movie.original_title ?? movie.title,
    rating: movie.vote_average,
    posterPath: movie.poster_path ?? null,
    availabilityTypes: movieAvailabilityTypes,
  };
}

async function getDiscoverResults(parameters, signal) {
  const firstPage = await requestTmdb('/3/discover/movie', parameters, signal);
  const pageCount = Math.min(firstPage.total_pages, maxCatalogPages);
  const additionalPages = await Promise.all(
    Array.from({ length: pageCount - 1 }, (_, index) =>
      requestTmdb(
        '/3/discover/movie',
        {
          ...parameters,
          page: String(index + 2),
        },
        signal,
      ),
    ),
  );

  return [firstPage, ...additionalPages].flatMap((page) => page.results);
}

const server = createServer(async (request, response) => {
  const requestUrl = new URL(request.url ?? '/', 'http://localhost');
  const path = requestUrl.pathname;
  const isSearch = path === '/api/movies/search';
  const selectedRating = Number(requestUrl.searchParams.get('rating') ?? '8');

  if (path !== '/api/movies' && !isSearch) {
    sendJson(response, 404, { error: 'Not found.' });
    return;
  }

  if (request.method !== 'GET') {
    sendJson(response, 405, { error: 'Method not allowed.' });
    return;
  }

  const query = requestUrl.searchParams.get('query')?.trim() ?? '';
  if (isSearch && (query.length < 2 || query.length > 100)) {
    sendJson(response, 400, {
      error: 'Search query must be between 2 and 100 characters.',
    });
    return;
  }

  if (
    !isSearch &&
    (!Number.isFinite(selectedRating) || selectedRating < 0 || selectedRating > 10)
  ) {
    sendJson(response, 400, {
      error: 'Rating must be a number between 0 and 10.',
    });
    return;
  }

  if (!process.env.TMDB_API_READ_ACCESS_TOKEN) {
    sendJson(response, 503, {
      error: 'TMDB_API_READ_ACCESS_TOKEN is not configured.',
    });
    return;
  }

  const abortController = new AbortController();
  response.on('close', () => {
    if (!response.writableEnded) {
      abortController.abort();
    }
  });

  try {
    const primeVideoProviders = await getPrimeVideoProviders(abortController.signal);

    if (primeVideoProviders.length === 0) {
      sendJson(response, 502, {
        error: `TMDb has no Prime Video listings for region ${region}.`,
      });
      return;
    }

    const primeVideoProviderIds = new Set(
      primeVideoProviders.map((provider) => provider.provider_id),
    );

    if (isSearch) {
      const searchResults = await requestTmdb(
        '/3/search/movie',
        {
          query,
          language,
          page: '1',
          region,
        },
        abortController.signal,
      );
      const matchingMovies = await Promise.all(
        searchResults.results.slice(0, maxSearchCandidates).map(async (movie) => {
          const watchProviders = await requestTmdb(
            `/3/movie/${movie.id}/watch/providers`,
            {},
            abortController.signal,
          );
          const regionalProviders = watchProviders.results?.[region] ?? {};
          const movieAvailabilityTypes = availabilityTypes.filter((type) =>
            regionalProviders[type]?.some((provider) =>
              primeVideoProviderIds.has(provider.provider_id),
            ),
          );
          return movieAvailabilityTypes.length ? toMovie(movie, movieAvailabilityTypes) : null;
        }),
      );

      sendJson(
        response,
        200,
        matchingMovies.filter((movie) => movie !== null),
      );
      return;
    }

    const ratingLowerBound = Math.max(0, selectedRating - 0.05);
    const ratingUpperBound = Math.min(10, selectedRating + 0.05);
    const catalogParameters = {
      language,
      page: '1',
      sort_by: 'popularity.desc',
      'vote_average.gte': ratingLowerBound.toFixed(2),
      'vote_average.lte': ratingUpperBound.toFixed(2),
      'vote_count.gte': '100',
      watch_region: region,
      with_watch_providers: primeVideoProviders.map((provider) => provider.provider_id).join('|'),
    };
    const moviesById = new Map();
    const resultsByAvailability = await Promise.all(
      availabilityTypes.map((type) =>
        getDiscoverResults(
          {
            ...catalogParameters,
            with_watch_monetization_types: type,
          },
          abortController.signal,
        ),
      ),
    );

    resultsByAvailability.forEach((movies, typeIndex) => {
      const type = availabilityTypes[typeIndex];
      for (const movie of movies) {
        if (Math.round(movie.vote_average * 10) / 10 !== selectedRating) {
          continue;
        }

        const catalogMovie = moviesById.get(movie.id) ?? {
          movie,
          availabilityTypes: new Set(),
        };
        catalogMovie.availabilityTypes.add(type);
        moviesById.set(movie.id, catalogMovie);
      }
    });

    sendJson(
      response,
      200,
      [...moviesById.values()]
        .sort((first, second) => second.movie.popularity - first.movie.popularity)
        .slice(0, maxCatalogMovies)
        .map(({ movie, availabilityTypes: movieAvailabilityTypes }) =>
          toMovie(movie, [...movieAvailabilityTypes]),
        ),
    );
  } catch (error) {
    if (abortController.signal.aborted) {
      return;
    }

    console.error('TMDb catalog request failed:', error);
    sendJson(response, 502, {
      error: isSearch
        ? 'Movie search could not be completed with TMDb.'
        : 'The movie catalog could not be loaded from TMDb.',
    });
  }
});

server.listen(port, () => {
  console.log(`Movie catalog API listening on http://localhost:${port}`);
});
