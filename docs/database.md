# Database and migrations

The server uses Drizzle ORM with PostgreSQL. The schema is code-first in
`apps/server/src/db/schema.ts`; SQL migrations are generated from it and
committed under `apps/server/drizzle/`.

## Baseline

The template ships a single squashed baseline migration
(`apps/server/drizzle/0000_*.sql`) that creates only the better-auth tables
(`user`, `session`, `account`, `verification`). When you adopt the template for a
project with no data yet, you can regenerate the baseline from scratch.

## Workflow

1. Edit `apps/server/src/db/schema.ts`.
2. Generate a migration:

   ```bash
   npm run db:generate
   ```

3. Review the generated SQL under `apps/server/drizzle/`.
4. Apply it:

   ```bash
   npm run db:migrate
   ```

`db:migrate` runs `apps/server/scripts/migrate.ts`: the migrator behind
`drizzle-kit migrate`, but it prints the database error when a migration fails.
All pending migrations run in one transaction, so a failure changes nothing.

`db:push` exists for local experimentation but should not be used against
shared environments; always commit migrations.

## Environment

`drizzle.config.ts` reads `DATABASE_URL` from the environment. In development
that comes from `apps/server/.env` (loaded by the `db:*` scripts). In containers
it is provided by Compose.

## Place data

- `area` holds the 14 Phnom Penh districts, inserted by migration `0010`.
  `place.area` is a foreign key to `area.district`, so use an exact district name.
- `place` has the shape of the research database's `tvna.final_dataset`
  (`TvNa-Web`), plus website-only columns: `name_km`, `province`, `rating`,
  `reviews_count`, `is_24_hours`, `is_partnered`, `address`, `description`,
  `lat`, `lng` and `tags`. The first photo is the cover image.
- `clip` holds the TikTok videos that `place.mentions[].clip_id` names.

Migration `0010` renames the areas `BKK1`, `Toul Kork` and `Doun Penh`. If a
place has any other area that is not a district, it stops, lists the names and
changes nothing. Give those places a district name, then migrate again.

| Command | What it does |
| --- | --- |
| `npm run seed:places` | Adds or resets the demo places |
| `npm run seed:research` | Copies areas, clips and places from the research database |

`seed:research` reads `RESEARCH_DATABASE_URL` in a read-only transaction and
writes to `DATABASE_URL` in one transaction. Run it again to pick up changes: ids
are kept, only changed rows are updated, and the website-only columns are never
overwritten. The one exception is `lat` and `lng`: while both are empty, it fills
them from the pin (`!3d<lat>!4d<lng>`) in the place's Google Maps link, so running
it again also fills places seeded without them. A short link has no pin, and
coordinates already set are kept even if the link changes. It lists places it
skips (no area, no name, or malformed photos or mentions) and mentions whose clip
does not exist. It does not delete places that were removed from research.

## Time zone

`timestamp` columns have no time zone and always hold UTC. The server's pool
(`apps/server/src/database.ts`) sets every session to UTC, so `now()` is correct
whatever the database default is; `db:migrate` and the seed scripts share that
pool. Other connections, such as `psql`, use the database default: run
`set time zone 'UTC';` before writing timestamps with `now()`.

## Migrations in production

The server container runs `db:migrate` on startup before booting (see
`docker/server-entrypoint.sh`). For an additive migration you can instead run it
as a one-off step before deploying the new image. The entrypoint ignores
arguments, so replace it:

```bash
# development
docker compose run --rm --entrypoint npm server run db:migrate
# production
docker compose --env-file .env.production -f docker-compose.prod.yml \
  run --rm --entrypoint npm server run db:migrate
```

Migrations are additive by default. For destructive changes, ship an
expand → migrate → contract sequence across releases.

### Migration 0010 is not additive

`0010` drops `place.image`, `place.price_level` and `place.hours`, and changes
the type of `place.category` and `place.photos`. An older server still starts and
passes its health check on the new schema, but every place request, and every plan
request, fails. Don't run `0010` as a one-off step while the old server is up.

Run these steps in `bash`. The backup is the only way back, so don't skip step 4.

1. Choose how to reach the database.
   - **By URL.** Set the variable in your shell; these commands don't read `.env`.
     Encode special characters in the password, such as `@` as `%40`. The server
     accepts a plain `@`, but `pg_dump` takes the rest of the password as the host.

     ```bash
     export DATABASE_URL='postgresql://user:p%40ssword@host:5432/database'
     ```

     `pg_dump` must be at least the server's major version. If yours is older or
     missing, put this before each `psql`, `pg_dump` and `pg_restore` command:

     ```bash
     docker run --rm --network host --user "$(id -u):$(id -g)" -v "$PWD":/w -w /w postgres:17-alpine
     ```

   - **Production Compose.** The `db` service publishes no port, so run the tools
     inside it. This is only for the Compose database: if `DATABASE_URL` in
     `.env.production` names another server, use the URL commands.

     ```bash
     compose() { docker compose --env-file .env.production -f docker-compose.prod.yml "$@"; }
     ```

2. Look for areas that would stop the migration (see [Place data](#place-data)):

   ```bash
   # by URL
   psql "${DATABASE_URL:?}" -c 'select distinct area from place'
   # production Compose
   compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select distinct area from place"'
   ```

3. Stop the old server, so that nothing is written after the backup (with Compose,
   `compose stop server`). Then back up:

   ```bash
   # by URL
   pg_dump --format=custom --file=before-0010.dump "${DATABASE_URL:?}"
   # production Compose
   compose exec -T db sh -c 'pg_dump --format=custom -U "$POSTGRES_USER" "$POSTGRES_DB"' > before-0010.dump
   ```

4. **Check the backup. Don't deploy unless both commands succeed** and the first
   prints a line with `TABLE DATA public place`. The second reads the whole file, so
   it also catches a cut-off one.

   ```bash
   # by URL
   pg_restore --list before-0010.dump | grep 'TABLE DATA public place '
   pg_restore --file=/dev/null before-0010.dump
   # production Compose
   compose exec -T db pg_restore --list < before-0010.dump | grep 'TABLE DATA public place '
   compose exec -T db pg_restore --file=/dev/null < before-0010.dump
   ```

5. Clear the URLs, then deploy the new server (with Compose,
   `compose up -d --build`). It applies `0010`, then boots.

   ```bash
   unset DATABASE_URL NEW_DATABASE_URL
   ```

   A shell variable overrides `.env` and `.env.production`, so a URL left set would
   send later Compose and `npm run` commands to this database.

There is no down migration. To roll back, stop the server and restore the backup
into a new, empty database. Anything written after the backup is lost.

```bash
# by URL: create the empty database first, and encode this password too
export NEW_DATABASE_URL='postgresql://user:p%40ssword@host:5432/new_database'
pg_restore --no-owner --exit-on-error --dbname="${NEW_DATABASE_URL:?}" before-0010.dump
# production Compose
compose exec -T db sh -c 'createdb -U "$POSTGRES_USER" tvna_restored'
compose exec -T db sh -c 'pg_restore --no-owner --exit-on-error -U "$POSTGRES_USER" --dbname=tvna_restored' < before-0010.dump
```

Run `unset DATABASE_URL NEW_DATABASE_URL` again, or the old server could still use
the migrated database. Then point the server at the restored database and deploy the
old image. With production Compose, set `POSTGRES_DB=tvna_restored` in
`.env.production`; if that file also sets `DATABASE_URL`, change it too, because it
takes priority over `POSTGRES_DB`.
