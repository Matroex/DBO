CREATE TABLE character_tower_sessions (
 character_id uuid NOT NULL,
 quest_id text NOT NULL,
 step_index integer NOT NULL CHECK(step_index>=0),
 session_id uuid NOT NULL UNIQUE,
 state jsonb NOT NULL CHECK(jsonb_typeof(state)='object'),
 started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(character_id,quest_id,step_index),
 FOREIGN KEY(character_id,quest_id) REFERENCES character_quest_progress(character_id,quest_id) ON DELETE CASCADE
);
