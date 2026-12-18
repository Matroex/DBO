-- Etap 2 podboju planet: kto kontroluje planetę, historia ataków (z niej liczy się minutowy odstęp) oraz codzienna wypłata o 20:00.
CREATE TABLE planet_control(
 planet_id text PRIMARY KEY CHECK(length(planet_id) BETWEEN 1 AND 64),
 guild_id uuid NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
 taken_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX planet_control_guild_idx ON planet_control(guild_id);

CREATE TABLE planet_battles(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 planet_id text NOT NULL,
 attacker_guild uuid NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
 defender_guild uuid REFERENCES guilds(id) ON DELETE SET NULL,
 attacker_character uuid REFERENCES characters(id) ON DELETE SET NULL,
 battle_id uuid,
 result text NOT NULL CHECK(result IN ('win','loss','takeover')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX planet_battles_guild_idx ON planet_battles(attacker_guild,created_at DESC);

-- Kiedy ostatnio wypłacono planety; wypłata jest jedna na dobę (o 20:00 czasu polskiego), a jej wynik zostaje w dzienniku.
CREATE TABLE planet_payout_state(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 last_paid_at timestamptz NOT NULL
);
CREATE TABLE planet_payouts(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 guild_id uuid NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
 amount integer NOT NULL CHECK(amount>0),
 planets text[] NOT NULL,
 paid_at timestamptz NOT NULL DEFAULT now()
);
