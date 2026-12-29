CREATE TABLE "place_source_video" (
	"id" text PRIMARY KEY NOT NULL,
	"place_id" text NOT NULL,
	"video_url" text NOT NULL,
	"creator" text,
	"cover_url" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "place_source_video" ADD CONSTRAINT "place_source_video_place_id_place_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."place"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "place_source_video_place_url_idx" ON "place_source_video" USING btree ("place_id","video_url");--> statement-breakpoint
CREATE INDEX "place_source_video_place_id_idx" ON "place_source_video" USING btree ("place_id");