CREATE TABLE "active_match" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"match_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "match_artwork" (
	"match_id" uuid PRIMARY KEY NOT NULL,
	"content" "bytea" NOT NULL,
	"content_type" text NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "matches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"home_name" text NOT NULL,
	"away_name" text NOT NULL,
	"home_color" text DEFAULT '#2F6BFF' NOT NULL,
	"away_color" text DEFAULT '#E5364D' NOT NULL,
	"competition" text DEFAULT '' NOT NULL,
	"kickoff_at" timestamp with time zone NOT NULL,
	"sportapi_fixture_id" text,
	"sportapi_label" text,
	"espn_event_id" text,
	"espn_label" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "scoreboards" ADD COLUMN "match_id" uuid;--> statement-breakpoint
ALTER TABLE "active_match" ADD CONSTRAINT "active_match_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_artwork" ADD CONSTRAINT "match_artwork_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scoreboards" ADD CONSTRAINT "scoreboards_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
INSERT INTO "matches" ("id", "home_name", "away_name", "home_color", "away_color", "competition", "kickoff_at", "sportapi_fixture_id", "sportapi_label", "espn_event_id", "espn_label")
VALUES ('00000000-0000-4000-8000-000000002511', 'Persib Bandung', 'FC Seoul', '#1A5FF0', '#D8182C', 'AFC Champions League Two', '2026-11-25T12:15:00Z', '18612737', 'Persib Bandung vs FC Seoul', '401912753', 'Persib Bandung vs FC Seoul');
--> statement-breakpoint
INSERT INTO "active_match" ("id", "match_id") VALUES (1, '00000000-0000-4000-8000-000000002511');
--> statement-breakpoint
UPDATE "scoreboards" SET "match_id" = '00000000-0000-4000-8000-000000002511' WHERE "match_date" = '2026-11-25';
--> statement-breakpoint
DELETE FROM "scoreboards" WHERE "match_id" IS NULL;
