CREATE TABLE character_spirit_progress (
 character_id uuid PRIMARY KEY REFERENCES characters(id),
 level integer NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 36),
 points numeric(8,2) NOT NULL DEFAULT 0 CHECK (points>=0),
 bonuses jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(bonuses)='object')
);
