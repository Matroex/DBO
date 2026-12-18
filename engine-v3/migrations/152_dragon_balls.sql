-- Smocze kule: 7 wspólnych kul dla całej gry (na ziemi albo u posiadacza), i życzenia.
CREATE TABLE dragon_balls (
 star smallint PRIMARY KEY CHECK (star BETWEEN 1 AND 7),
 holder_id uuid REFERENCES characters(id) ON DELETE SET NULL,
 map_id text,
 x integer,
 y integer
);
INSERT INTO dragon_balls(star) SELECT generate_series(1,7);
-- Po życzeniu kule śpią do dormant_until.
CREATE TABLE dragon_ball_state (singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton), dormant_until timestamptz);
INSERT INTO dragon_ball_state DEFAULT VALUES;
CREATE TABLE dragon_ball_attacks (attacker_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE, attacked_at timestamptz NOT NULL);
CREATE TABLE dragon_wishes (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 character_id uuid REFERENCES characters(id) ON DELETE SET NULL,
 character_name text NOT NULL,
 wish text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
-- Smocze Monety w Depozycie gildii.
ALTER TABLE guilds ADD COLUMN dragon_coin_balance numeric(40,0) NOT NULL DEFAULT 0 CHECK (dragon_coin_balance>=0);
ALTER TABLE guild_deposit_ledger DROP CONSTRAINT guild_deposit_ledger_currency_check, ADD CONSTRAINT guild_deposit_ledger_currency_check CHECK (currency IN ('zeni','exp','dragon_coin'));
ALTER TABLE guild_deposit_receipts DROP CONSTRAINT guild_deposit_receipts_currency_check, ADD CONSTRAINT guild_deposit_receipts_currency_check CHECK (currency IN ('zeni','exp','dragon_coin'));
