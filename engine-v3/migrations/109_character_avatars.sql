-- Avatary graczy w bazie: przetrwają przebudowę kontenera i trafiają do tej samej kopii co postacie.
CREATE TABLE character_avatars(
 character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
 sha256 text NOT NULL CHECK(sha256 ~ '^[a-f0-9]{64}$'),
 bytes bytea NOT NULL CHECK(octet_length(bytes) BETWEEN 1 AND 262144),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX character_avatars_sha256 ON character_avatars(sha256);
