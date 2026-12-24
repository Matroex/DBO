-- [57b] Talie i talia startowa. `starter`: tyle sztuk karty zostaje w albumie na zawsze (talia startowa).
ALTER TABLE character_cards ADD COLUMN starter integer NOT NULL DEFAULT 0 CHECK(starter>=0),
 ADD CHECK(starter<=normal+holo);
-- Legalność talii liczy się przy odczycie, więc sprzedaż albo zniszczenie karty nie wymaga zmian w talii.
CREATE TABLE character_card_decks (
 id uuid PRIMARY KEY,
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 name text NOT NULL CHECK(char_length(name) BETWEEN 1 AND 30),
 cards jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX character_card_decks_owner ON character_card_decks(character_id,created_at);
