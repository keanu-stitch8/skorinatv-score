ALTER TABLE "matches" ADD COLUMN "lineup_source" text;--> statement-breakpoint
UPDATE "matches" SET "lineup_source" = 'betsapi' WHERE "betsapi_event_id" IS NOT NULL;