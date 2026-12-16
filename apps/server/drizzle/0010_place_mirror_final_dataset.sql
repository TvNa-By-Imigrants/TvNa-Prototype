-- Make `place` mirror the pipeline's final_dataset. Existing rows are converted, never dropped,
-- because itinerary_item rows may point at them (ON DELETE RESTRICT).
CREATE TABLE "area" (
	"district" text PRIMARY KEY NOT NULL,
	"district_km" text
);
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
ALTER TABLE "place" ADD COLUMN "photos_new" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
UPDATE "place" SET "photos_new" = COALESCE((
	SELECT jsonb_agg(
		jsonb_build_object('url', t.url, 'source', NULL::text, 'credit', NULL::text)
		ORDER BY t.ord
	)
	FROM unnest(
		CASE WHEN "image" = ANY("photos") THEN "photos" ELSE ARRAY["image"] || "photos" END
	) WITH ORDINALITY AS t(url, ord)
), '[]'::jsonb);--> statement-breakpoint
ALTER TABLE "place" DROP COLUMN "photos";--> statement-breakpoint
ALTER TABLE "place" RENAME COLUMN "photos_new" TO "photos";--> statement-breakpoint
DROP INDEX "place_price_level_idx";--> statement-breakpoint
ALTER TABLE "place" DROP COLUMN "price_level";--> statement-breakpoint
ALTER TABLE "place" DROP COLUMN "hours";--> statement-breakpoint
ALTER TABLE "place" DROP COLUMN "image";--> statement-breakpoint
CREATE INDEX "place_category_idx" ON "place" USING gin ("category");
