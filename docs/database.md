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
overwritten. It lists places it skips (no area, no name, or malformed photos or
mentions) and mentions whose clip does not exist. It does not delete places that were removed from research.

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
docker compose run --rm --entrypoint npm server run db:migrate
```

Migrations are additive by default. For destructive changes, ship an
expand → migrate → contract sequence across releases.

### Migration 0010 is not additive

`0010` drops `place.image`, `place.price_level` and `place.hours`, and changes
the type of `place.category` and `place.photos`. An older server still starts and
passes its health check on the new schema, but every place request, and every plan
request, fails. Don't run `0010` as a one-off step while the old server is up.

1. Check for areas that would stop the migration:
   `select distinct area from place;` (see [Place data](#place-data)).
2. Stop the old server, or accept a short outage while the new one starts.
3. Back up the database:
   `pg_dump --format=custom --file=before-0010.dump "$DATABASE_URL"`.
4. Deploy the new server. It applies `0010`, then boots.

There is no down migration. To roll back, stop the server, restore the backup
into a new, empty database, point `DATABASE_URL` at it, and deploy the old image:

```bash
pg_restore --no-owner --dbname="$NEW_DATABASE_URL" before-0010.dump
```

Anything written after the backup is lost.
