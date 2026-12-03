-- Preserve legacy spiritual advancement history separately from live progress.
CREATE TABLE legacy_test_spirit_history (
 character_id uuid PRIMARY KEY REFERENCES legacy_test_imports(character_id) DEFERRABLE INITIALLY DEFERRED,
 entries jsonb NOT NULL CHECK(jsonb_typeof(entries)='array' AND jsonb_array_length(entries)<=15)
);
