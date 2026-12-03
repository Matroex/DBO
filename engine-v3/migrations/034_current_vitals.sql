CREATE TABLE character_current_vitals (
 character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
 hp numeric NOT NULL CHECK (hp >= 0 AND hp < 'Infinity'::numeric),
 ki numeric NOT NULL CHECK (ki >= 0 AND ki < 'Infinity'::numeric),
 updated_at timestamptz NOT NULL DEFAULT now()
);
