-- Skrzynia Postaci (task [15e]). Zapakowana postać jest odpięta od konta jak usunięta (deleted_at),
-- więc rankingi, poczta, arena i mapa ją pomijają; packed_box to jednorazowy klucz zapisany w skrzyni.
ALTER TABLE characters ADD COLUMN packed_box uuid UNIQUE,
 ADD CONSTRAINT character_packed_is_detached CHECK(packed_box IS NULL OR deleted_at IS NOT NULL);
ALTER TABLE character_item_operation_receipts DROP CONSTRAINT character_item_operation_receipts_action_check;
ALTER TABLE character_item_operation_receipts ADD CONSTRAINT character_item_operation_receipts_action_check CHECK(action IN ('open','buy_senzu','battle_bean','shop_buy','shop_sell','dust_exchange','premium_buy','box_pack','box_open'));

DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES
 (new_id,'item','skrzynia-postaci','{"name":"Skrzynia Postaci","slot":"uzytkowy","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","sell":0,"sellable":false,"tradeable":true,"base":{},"image":"assets/items/turniej-skrzynka-duza.png","description":"Pakuje inną postać z Twojego konta. Zapakowaną można sprzedać na targu i otworzyć na innym koncie."}')
 ON CONFLICT DO NOTHING;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
