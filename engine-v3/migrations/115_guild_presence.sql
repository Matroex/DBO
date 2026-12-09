-- Lista członków gildii jak w głównej wersji: kolejność dołączenia i status aktywności.
ALTER TABLE guild_members ADD COLUMN joined_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE characters ADD COLUMN last_seen_at timestamptz;
