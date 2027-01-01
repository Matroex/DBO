-- [L30] Historia Sklepu Premium i sprawdzenie „kupione” filtrują action='premium_buy'; bez indeksu czytały wszystkie pokwitowania postaci.
CREATE INDEX premium_buy_receipts_idx ON character_item_operation_receipts(character_id,created_at DESC) WHERE action='premium_buy';
