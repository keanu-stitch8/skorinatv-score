-- One artwork per match and graphic: existing rows become the /stats artwork.
ALTER TABLE "match_artwork" ADD COLUMN "kind" text DEFAULT 'stats' NOT NULL;--> statement-breakpoint
ALTER TABLE "match_artwork" DROP CONSTRAINT "match_artwork_pkey";--> statement-breakpoint
ALTER TABLE "match_artwork" ADD CONSTRAINT "match_artwork_match_id_kind_pk" PRIMARY KEY("match_id","kind");
