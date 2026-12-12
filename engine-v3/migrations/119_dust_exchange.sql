-- Kowale: wymiana pyłu zapisuje pokwitowania, a w treści gry pojawia się reguła "blacksmiths" (bez kowali).
ALTER TABLE character_item_operation_receipts DROP CONSTRAINT character_item_operation_receipts_action_check;
ALTER TABLE character_item_operation_receipts ADD CONSTRAINT character_item_operation_receipts_action_check CHECK(action IN ('open','buy_senzu','battle_bean','shop_buy','shop_sell','dust_exchange'));
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 VALUES (new_id,'combat_rules','blacksmiths','{"smiths":[],"tiers":[{"itemId":"dragon-ball-dust","label":"Żółty","rate":1,"gold":0},{"itemId":"dragon-ball-dust-common","label":"Szary","rate":100,"gold":100},{"itemId":"dragon-ball-dust-rare","label":"Zielony","rate":100,"gold":500},{"itemId":"dragon-ball-dust-epic","label":"Czarny","rate":100,"gold":2000}]}') ON CONFLICT DO NOTHING;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
