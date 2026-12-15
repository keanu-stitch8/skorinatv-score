CREATE TABLE "hosts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"ig" text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "hosts_ig_unique" ON "hosts" USING btree (lower("ig"));
--> statement-breakpoint
-- Match the previous picker: the last appearance in kickoff order wins.
INSERT INTO hosts (name, ig)
SELECT DISTINCT ON (lower(profile->>'ig')) profile->>'name', profile->>'ig'
FROM matches
CROSS JOIN LATERAL jsonb_array_elements(matches.hosts) WITH ORDINALITY AS roster(profile, position_no)
WHERE profile->>'name' <> '' AND profile->>'ig' <> ''
ORDER BY lower(profile->>'ig'), kickoff_at DESC, created_at DESC, position_no DESC;
