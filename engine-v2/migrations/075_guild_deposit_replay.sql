-- Keep operation identifiers after a guild is dissolved; they are not spendable balances.
CREATE TABLE guild_deposit_receipts (
 character_id uuid NOT NULL REFERENCES characters(id),
 operation_id uuid NOT NULL,
 guild_id uuid NOT NULL,
 currency text NOT NULL CHECK (currency IN ('zeni','exp')),
 amount numeric(40,0) NOT NULL CHECK (amount>0),
 credited numeric(40,0) NOT NULL CHECK (credited>0),
 PRIMARY KEY(character_id,operation_id)
);
INSERT INTO guild_deposit_receipts(character_id,operation_id,guild_id,currency,amount,credited)
 SELECT character_id,operation_id,guild_id,currency,amount,credited FROM guild_deposit_ledger;
