-- Wojny gildii (1 godzina, punkt za wygrany pojedynek) i pojedynki PvP z mapy świata.
CREATE TABLE guild_wars (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 guild_a uuid NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
 guild_b uuid NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
 declared_by uuid REFERENCES characters(id) ON DELETE SET NULL,
 started_at timestamptz NOT NULL DEFAULT now(),
 ends_at timestamptz NOT NULL,
 status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','finished')),
 score_a integer NOT NULL DEFAULT 0 CHECK (score_a>=0),
 score_b integer NOT NULL DEFAULT 0 CHECK (score_b>=0),
 winner uuid REFERENCES guilds(id) ON DELETE SET NULL,
 reward_exp numeric(40,0) NOT NULL DEFAULT 0,
 finished_at timestamptz,
 CHECK (guild_a<>guild_b)
);
-- Między tą samą parą gildii może trwać tylko jedna wojna naraz.
CREATE UNIQUE INDEX guild_wars_active_pair ON guild_wars(LEAST(guild_a,guild_b),GREATEST(guild_a,guild_b)) WHERE status='active';
CREATE INDEX guild_wars_active_end ON guild_wars(ends_at) WHERE status='active';
CREATE INDEX guild_wars_guild_a ON guild_wars(guild_a,started_at DESC);
CREATE INDEX guild_wars_guild_b ON guild_wars(guild_b,started_at DESC);
CREATE TABLE pvp_map_fights (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 operation_id uuid NOT NULL,
 battle_id uuid NOT NULL,
 attacker_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 defender_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 outcome text NOT NULL CHECK (outcome IN ('win','loss','draw')),
 war_id uuid REFERENCES guild_wars(id) ON DELETE SET NULL,
 zenkai jsonb,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(attacker_id,operation_id)
);
CREATE INDEX pvp_map_fights_pair ON pvp_map_fights(attacker_id,defender_id,created_at DESC);
