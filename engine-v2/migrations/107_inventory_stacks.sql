-- Identical items share one bag cell (the stack of the original game), so a cell is no longer unique.
ALTER TABLE inventory_items DROP CONSTRAINT IF EXISTS inventory_items_character_id_bag_slot_key;
CREATE INDEX IF NOT EXISTS inventory_items_bag_cell ON inventory_items(character_id,bag_slot);
