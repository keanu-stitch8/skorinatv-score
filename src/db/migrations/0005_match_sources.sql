ALTER TABLE "matches" ADD COLUMN "milklife_match_id" text;--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "milklife_label" text;--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "score_source" text DEFAULT 'manual' NOT NULL;--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "stats_source" text;--> statement-breakpoint
UPDATE "matches" SET "score_source" = 'sportapi' WHERE "sportapi_fixture_id" IS NOT NULL;--> statement-breakpoint
UPDATE "matches" SET "stats_source" = 'espn' WHERE "espn_event_id" IS NOT NULL;
