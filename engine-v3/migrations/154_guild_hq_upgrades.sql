-- Kwatera etap 2: kupione ulepszenia, włączone dziś bonusy i dzienne limity bossa gildyjnego oraz dungeonu.
CREATE TABLE guild_hq_upgrades (
 guild_id uuid NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
 key text NOT NULL,
 level integer NOT NULL CHECK (level BETWEEN 1 AND 5),
 PRIMARY KEY (guild_id,key)
);
CREATE TABLE guild_hq_buffs (
 guild_id uuid PRIMARY KEY REFERENCES guilds(id) ON DELETE CASCADE,
 day date NOT NULL,
 active integer NOT NULL CHECK (active BETWEEN 0 AND 6)
);
CREATE TABLE guild_daily_uses (
 guild_id uuid NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
 day date NOT NULL,
 kind text NOT NULL CHECK (kind IN ('boss','dungeon')),
 success boolean NOT NULL,
 PRIMARY KEY (guild_id,day,kind)
);
