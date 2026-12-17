ALTER TABLE "matches" ADD COLUMN "standings_source" text;--> statement-breakpoint
UPDATE "matches" SET "standings_source" = CASE
  WHEN "stats_source" = 'asean' AND "asean_match_id" IS NOT NULL THEN 'asean'
  WHEN "stats_source" = 'ileague' AND "ileague_match_id" IS NOT NULL THEN 'ileague'
  WHEN "betsapi_event_id" IS NOT NULL THEN 'betsapi'
END;
