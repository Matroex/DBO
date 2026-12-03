-- Provenance of imports into a disposable test database; no automatic import.
CREATE TABLE legacy_test_imports (
 legacy_id text PRIMARY KEY CHECK(length(legacy_id) BETWEEN 1 AND 512),
 account_id uuid NOT NULL REFERENCES accounts(id),
 character_id uuid NOT NULL UNIQUE REFERENCES characters(id),
 source_hash text NOT NULL CHECK(source_hash ~ '^[0-9a-f]{64}$'),
 imported_at timestamptz NOT NULL DEFAULT now()
);
