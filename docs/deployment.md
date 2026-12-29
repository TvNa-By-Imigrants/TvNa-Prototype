# Deployment

The template ships container images for both apps and a Compose stack.

## Images

- `docker/server.Dockerfile` — builds `@repo/contracts` and `@repo/server`,
  then runs `node apps/server/dist/main.js`. The entrypoint applies pending
  migrations before starting.
- `docker/client.Dockerfile` — builds the Vite client and serves it with nginx,
  proxying `/api` to the `server` service.

Build from the repository root (the build context needs the workspaces):

```bash
docker build -f docker/server.Dockerfile -t app-server .
docker build -f docker/client.Dockerfile -t app-client .
```

## Compose

```bash
cp .env.example .env   # set real secrets
docker compose up -d --build
docker compose exec server sh -c "cd /app && npm run seed:admin -w @repo/server"
```

- Client: http://localhost:3000
- API health: http://localhost:3001/api/health
- Postgres: localhost:5432

To copy the real places, set `RESEARCH_DATABASE_URL` in your shell and pass it to a
one-off container. The Compose files leave it out because the running server does
not need it:

```bash
# development
docker compose run --rm -e RESEARCH_DATABASE_URL --entrypoint npm server run seed:research
# production
docker compose --env-file .env.production -f docker-compose.prod.yml \
  run --rm -e RESEARCH_DATABASE_URL --entrypoint npm server run seed:research
```

Places seeded before coordinates were read from their Google Maps links have no
map position; run the same command once more to fill it (see
[database.md](./database.md#place-data)).

For production, use the standalone production Compose file:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
```

## Environment

| Variable | Purpose |
| --- | --- |
| `APP_NAME` | Human-readable app name (auth, logs) |
| `PORT` | API port (default `3001`) |
| `NODE_ENV` | `production` enables secure cookies and quiet logs |
| `LOG_LEVEL` | Fastify/pino log level |
| `TRUSTED_ORIGINS` | Comma-separated allowed origins |
| `BETTER_AUTH_URL` | Public base URL of the API |
| `BETTER_AUTH_SECRET` | **Required.** Session signing secret |
| `DATABASE_URL` | PostgreSQL connection string |
| `RESEARCH_DATABASE_URL` | Research database read by `seed:research`; the running server does not use it |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Used by `seed:admin` |
| `VITE_API_URL` | Client API base (empty in dev to use the proxy) |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name (server only, for photo uploads) |
| `CLOUDINARY_API_KEY` | Cloudinary API key (server only) |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret (server only) |
| `CLOUDINARY_URL` | Optional single Cloudinary connection string (server only) |

Photo uploads require either all three `CLOUDINARY_CLOUD_NAME`,
`CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` variables, or
`CLOUDINARY_URL` (`cloudinary://API_KEY:API_SECRET@CLOUD_NAME`). Both Compose
files pass these through to the `server` service from the host environment or
`.env`. With `NODE_ENV=production`, missing or invalid Cloudinary configuration
stops the server at startup; in development, signature requests return 503
until it is configured. Never expose these variables to the `client` service
or commit real values.

Never commit `.env`. Provide secrets through your platform's secret store.

## Health and readiness

- `GET /api/health` returns `{ "status": "ok" }`.
- Compose gates `server` on the Postgres healthcheck.
- Configure your platform's health probe against `/api/health`.

## Release checklist

1. Migrations are committed and reviewed.
2. `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` pass in CI.
3. `BETTER_AUTH_SECRET` and database credentials are rotated per environment.
4. `NODE_ENV=production` so cookies are `secure`, `httpOnly`, `sameSite=lax`.
5. Rollback path: if the release has only additive migrations, redeploy the
   previous image. If it includes `0010`, that is not enough: back up the database
   first, deploy the migration and the new server together, and roll back by
   restoring the backup as well as the previous image. See
   [Migration 0010 is not additive](database.md#migration-0010-is-not-additive).
