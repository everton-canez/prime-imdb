# Prime Picks

An Angular app that initially lists up to 100 popular movies available on Prime Video in Portugal that match the selected TMDb rating rounded to one decimal place. The catalog and title search include subscription, rent, and buy options and label each movie's availability. A successful title search moves the slider to the first matching title's rating. These are not IMDb ratings. Movie posters are loaded from TMDb's image service. The rating-driven catalog and debounced title search use Angular's `rxResource`.

## Run locally

Create a TMDb account and generate an API Read Access Token in your account settings. Set `TMDB_API_READ_ACCESS_TOKEN` in `.env` (use `.env.example` as a template if needed). Keep `.env` private; the token is only used by the local API server.

Run the API server and Angular app in separate terminals:

```sh
npm run api
```

```sh
npm start
```

Open `http://localhost:4200/`.

The development server proxies `/api` requests to the local API server on port 3000. Rating and title-search changes are debounced before requests, while title matches in the loaded list update immediately. For deployment, configure your server to route `/api/movies` to `server.mjs` and set the environment variables there.

This product uses the TMDB API but is not endorsed or certified by TMDB.

## Build

```sh
npm run build
```
