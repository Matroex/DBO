ALTER TABLE guilds ADD COLUMN zeni_balance numeric(40,0) NOT NULL DEFAULT 0 CHECK (zeni_balance>=0);
ALTER TABLE guilds ADD COLUMN deposited_exp numeric(40,0) NOT NULL DEFAULT 0 CHECK (deposited_exp>=0);
ALTER TABLE guilds ADD COLUMN planet_key text CHECK (planet_key IN ('ziemia','vegeta','namek','mrozny-przyladek','demoniczny-krag'));
CREATE TABLE guild_deposit_ledger (
 guild_id uuid NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
 character_id uuid NOT NULL REFERENCES characters(id),
 operation_id uuid NOT NULL,
 currency text NOT NULL CHECK (currency IN ('zeni','exp')),
 amount numeric(40,0) NOT NULL CHECK (amount>0),
 credited numeric(40,0) NOT NULL CHECK (credited>0),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(character_id,operation_id)
);
CREATE INDEX guild_deposit_ledger_guild_idx ON guild_deposit_ledger(guild_id,character_id);
