CREATE TABLE tournaments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 day date NOT NULL,
 category text NOT NULL CHECK(category IN ('1-20','21-50','51-100')),
 revision_id uuid NOT NULL REFERENCES content_revisions(id),
 result jsonb CHECK(result IS NULL OR jsonb_typeof(result)='object'),
 finished_at timestamptz,
 CHECK((result IS NULL)=(finished_at IS NULL)),
 UNIQUE(day,category)
);
CREATE TABLE tournament_entrants (
 tournament_id uuid NOT NULL REFERENCES tournaments(id),
 character_id uuid NOT NULL REFERENCES characters(id),
 name text NOT NULL,
 level integer NOT NULL CHECK(level BETWEEN 1 AND 100),
 participant jsonb NOT NULL CHECK(jsonb_typeof(participant)='object'),
 enrolled_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tournament_id,character_id)
);
CREATE TABLE tournament_awards (
 tournament_id uuid PRIMARY KEY REFERENCES tournaments(id),
 character_id uuid NOT NULL REFERENCES characters(id),
 awarded_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(tournament_id,character_id) REFERENCES tournament_entrants(tournament_id,character_id)
);
