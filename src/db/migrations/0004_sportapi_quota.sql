ALTER TABLE "scoreboards" ADD COLUMN "quota" jsonb;--> statement-breakpoint
ALTER TABLE "scoreboards" DROP COLUMN "remaining";