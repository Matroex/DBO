-- Grafiki gildii (logo, tło, grafika gildyjna) oraz osobny poziom i EXP gildii (poziom planety zostaje w guilds.level).
CREATE TABLE guild_images (
 guild_id uuid NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK (kind IN ('logo','background','art')),
 sha256 text NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
 bytes bytea NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (guild_id,kind)
);
CREATE INDEX guild_images_sha ON guild_images(sha256);
ALTER TABLE guilds ADD COLUMN guild_level integer NOT NULL DEFAULT 1 CHECK (guild_level>=1);
ALTER TABLE guilds ADD COLUMN guild_exp numeric(40,0) NOT NULL DEFAULT 0 CHECK (guild_exp>=0);
