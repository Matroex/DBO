-- [57c] Gra karciana PvP: kolejka, zaproszenia, partie, ranking tygodniowy i miesięczny, jednorazowe nagrody.
CREATE TABLE card_queue (
 character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
 deck jsonb NOT NULL,
 joined_at timestamptz NOT NULL DEFAULT now(),
 seen_at timestamptz NOT NULL DEFAULT now()
);
-- Jedno wysłane zaproszenie na postać: nowe zastępuje poprzednie.
CREATE TABLE card_invites (
 from_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
 id uuid NOT NULL UNIQUE,
 to_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 deck jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX card_invites_target ON card_invites(to_id);
CREATE TABLE card_games (
 id uuid PRIMARY KEY,
 a_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 b_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE CHECK(b_id<>a_id),
 ranked boolean NOT NULL,
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','finished','cancelled')),
 state jsonb NOT NULL,
 version integer NOT NULL DEFAULT 1,
 a_seen timestamptz NOT NULL,
 b_seen timestamptz NOT NULL,
 a_closed boolean NOT NULL DEFAULT false,
 b_closed boolean NOT NULL DEFAULT false,
 -- Najbliższa chwila, w której coś dzieje się samo (koniec czasu albo 3 minuty nieobecności).
 next_at timestamptz NOT NULL,
 started_at timestamptz NOT NULL DEFAULT now(),
 finished_at timestamptz
);
CREATE INDEX card_games_a ON card_games(a_id,started_at DESC);
CREATE INDEX card_games_b ON card_games(b_id,started_at DESC);
CREATE INDEX card_games_due ON card_games(next_at) WHERE status='active';
CREATE TABLE card_ranking (
 kind text NOT NULL CHECK(kind IN ('week','month')),
 period date NOT NULL,
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 points integer NOT NULL,
 wins integer NOT NULL,
 games integer NOT NULL,
 reached_at timestamptz NOT NULL,
 PRIMARY KEY(kind,period,character_id)
);
-- Wpis oznacza, że nagrody za okres zostały rozesłane; powstaje w tej samej transakcji co listy.
CREATE TABLE card_reward_periods (
 kind text NOT NULL CHECK(kind IN ('week','month')),
 period date NOT NULL,
 settled_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(kind,period)
);
