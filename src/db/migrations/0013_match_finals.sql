CREATE TABLE "match_finals" (
	"match_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"source_key" text NOT NULL,
	"finished_at" timestamp with time zone NOT NULL,
	"data" jsonb,
	"saved_at" timestamp with time zone,
	CONSTRAINT "match_finals_match_id_kind_pk" PRIMARY KEY("match_id","kind")
);
--> statement-breakpoint
ALTER TABLE "scoreboards" ADD COLUMN "finished_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "match_finals" ADD CONSTRAINT "match_finals_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade ON UPDATE no action;