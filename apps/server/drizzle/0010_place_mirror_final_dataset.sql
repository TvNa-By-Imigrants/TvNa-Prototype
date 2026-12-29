-- Link places to a real district table and give `place` the shape of the research final_dataset.
-- Existing rows are converted, never dropped: itinerary_item rows may point at them (ON DELETE RESTRICT).
CREATE TABLE "area" (
	"district" text PRIMARY KEY NOT NULL,
	"district_km" text
);
--> statement-breakpoint
INSERT INTO "area" ("district", "district_km") VALUES
	('Boeng Keng Kang', 'បឹងកេងកង'),
	('Chamkar Mon', 'ចំការមន'),
	('Chbar Ampov', 'ច្បារអំពៅ'),
	('Chrouy Changvar', 'ជ្រោយចង្វារ'),
	('Dangkao', 'ដង្កោ'),
	('Daun Penh', 'ដូនពេញ'),
	('Kamboul', 'កំបូល'),
	('Mean Chey', 'មានជ័យ'),
	('Pou Senchey', 'ពោធិ៍សែនជ័យ'),
	('Prampi Makara', 'ប្រាំពីរមករា'),
	('Prek Pnov', 'ព្រែកព្នៅ'),
	('Russey Keo', 'ឫស្សីកែវ'),
	('Sen Sok', 'សែនសុខ'),
	('Tuol Kouk', 'ទួលគោក');
--> statement-breakpoint
UPDATE "place" SET "area" = 'Boeng Keng Kang' WHERE "area" = 'BKK1';--> statement-breakpoint
UPDATE "place" SET "area" = 'Tuol Kouk' WHERE "area" = 'Toul Kork';--> statement-breakpoint
UPDATE "place" SET "area" = 'Daun Penh' WHERE "area" = 'Doun Penh';--> statement-breakpoint
-- Stop here, before anything else changes, if a place has an area that is not a district.
DO $$
DECLARE
	unknown_areas text;
	districts text;
BEGIN
	SELECT string_agg(DISTINCT quote_literal(p."area"), ', ') INTO unknown_areas
	FROM "place" p
	WHERE NOT EXISTS (SELECT 1 FROM "area" a WHERE a."district" = p."area");

	IF unknown_areas IS NOT NULL THEN
		SELECT string_agg(a."district", ', ' ORDER BY a."district") INTO districts FROM "area" a;
		RAISE EXCEPTION 'place.area has names that are not districts: %. Change them to a district and migrate again. Districts: %.',
			unknown_areas, districts;
	END IF;
END $$;
--> statement-breakpoint
CREATE TABLE "clip" (
	"clip_id" text PRIMARY KEY NOT NULL,
	"creator" text,
	"video_url" text,
	"cover_url" text
);
--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN "price_range" text[];--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN "opening_hours" text[];--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN "google_maps_url" text;--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN "popularity" integer;--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN "area_description" text[];--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN "menu_items" text[];--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN "mentions" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN "published_at" timestamp with time zone;--> statement-breakpoint
UPDATE "place" SET "price_range" = ARRAY["price_level"] WHERE "price_level" IS NOT NULL;--> statement-breakpoint
UPDATE "place" SET "opening_hours" = ARRAY["hours"] WHERE "hours" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "place" ALTER COLUMN "category" TYPE text[] USING ARRAY["category"];--> statement-breakpoint
ALTER TABLE "place" ALTER COLUMN "category" SET DEFAULT '{}';--> statement-breakpoint
-- The first photo is now the cover, so the old image always goes first, then the other photos in order.
ALTER TABLE "place" ADD COLUMN "photos_new" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
UPDATE "place" SET "photos_new" = COALESCE((
	SELECT jsonb_agg(
		jsonb_build_object('url', t.url, 'source', NULL::text, 'credit', NULL::text)
		ORDER BY t.ord
	)
	FROM (
		SELECT "place"."image" AS url, 0::bigint AS ord WHERE "place"."image" <> ''
		UNION ALL
		SELECT p.url, p.ord FROM unnest("place"."photos") WITH ORDINALITY AS p(url, ord)
		WHERE p.url <> "place"."image"
	) t
), '[]'::jsonb);--> statement-breakpoint
ALTER TABLE "place" DROP COLUMN "photos";--> statement-breakpoint
ALTER TABLE "place" RENAME COLUMN "photos_new" TO "photos";--> statement-breakpoint
DROP INDEX "place_price_level_idx";--> statement-breakpoint
ALTER TABLE "place" DROP COLUMN "price_level";--> statement-breakpoint
ALTER TABLE "place" DROP COLUMN "hours";--> statement-breakpoint
ALTER TABLE "place" DROP COLUMN "image";--> statement-breakpoint
ALTER TABLE "place" ADD CONSTRAINT "place_area_area_district_fk" FOREIGN KEY ("area") REFERENCES "public"."area"("district") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "place_category_idx" ON "place" USING gin ("category");
