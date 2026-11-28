-- Quest progress is pinned to the immutable revision at acceptance.
CREATE TABLE character_quest_progress (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 quest_id text NOT NULL,
 revision_id uuid NOT NULL REFERENCES content_revisions(id),
 step_index integer NOT NULL DEFAULT 0 CHECK(step_index>=0),
 completed boolean NOT NULL DEFAULT false,
 started_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(character_id,quest_id)
);
CREATE TABLE character_quest_step_claims (
 character_id uuid NOT NULL,
 quest_id text NOT NULL,
 step_index integer NOT NULL CHECK(step_index>=0),
 claimed_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(character_id,quest_id,step_index),
 FOREIGN KEY(character_id,quest_id) REFERENCES character_quest_progress(character_id,quest_id) ON DELETE CASCADE
);
CREATE TABLE character_quest_step_counters (
 character_id uuid NOT NULL,
 quest_id text NOT NULL,
 step_index integer NOT NULL CHECK(step_index>=0),
 counter bigint NOT NULL DEFAULT 0 CHECK(counter>=0),
 PRIMARY KEY(character_id,quest_id,step_index),
 FOREIGN KEY(character_id,quest_id) REFERENCES character_quest_progress(character_id,quest_id) ON DELETE CASCADE
);
