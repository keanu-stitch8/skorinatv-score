CREATE TABLE "match_logos" (
	"match_id" uuid NOT NULL,
	"side" text NOT NULL,
	"content" "bytea" NOT NULL,
	"content_type" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "match_logos_match_id_side_pk" PRIMARY KEY("match_id","side")
);
--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "hosts" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "match_logos" ADD CONSTRAINT "match_logos_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade ON UPDATE no action;