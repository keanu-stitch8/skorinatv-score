ALTER TABLE "scoreboards" DROP COLUMN "match_date";--> statement-breakpoint
ALTER TABLE "scoreboards" ALTER COLUMN "match_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "scoreboards" ADD PRIMARY KEY ("match_id");
