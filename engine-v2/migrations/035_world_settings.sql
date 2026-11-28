CREATE TABLE character_world_settings (
 character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
 settings jsonb NOT NULL CHECK(jsonb_typeof(settings)='object'),
 updated_at timestamptz NOT NULL DEFAULT now()
);
