CREATE TABLE quest_stat_claims (
 character_id uuid NOT NULL REFERENCES characters(id),
 reward_id text NOT NULL,
 revision_id uuid NOT NULL REFERENCES content_revisions(id),
 deltas jsonb NOT NULL CHECK (jsonb_typeof(deltas)='object'),
 claimed_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(character_id,reward_id)
);
