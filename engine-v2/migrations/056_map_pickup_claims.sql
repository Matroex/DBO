CREATE TABLE character_map_pickup_claims (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 pickup_id text NOT NULL,
 revision_id uuid NOT NULL REFERENCES content_revisions(id),
 claimed_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(character_id,pickup_id)
);
