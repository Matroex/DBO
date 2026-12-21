-- Sklep Premium za Zeni (task [15]): efekty czasowe siedzą w character_shop_effects.
ALTER TABLE characters ADD COLUMN boss_reset_at timestamptz,
 ADD COLUMN transmission_points integer NOT NULL DEFAULT 0 CHECK(transmission_points>=0);
ALTER TABLE guilds ADD COLUMN premium_from timestamptz, ADD COLUMN premium_until timestamptz;
ALTER TABLE character_storage ADD COLUMN capsule_pages integer NOT NULL DEFAULT 0 CHECK(capsule_pages BETWEEN 0 AND 5);
-- Zaplanowany drugi trening (ulepszenie „Drugi trening”).
CREATE TABLE training_queue (
 character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
 attribute text NOT NULL,
 hours integer NOT NULL CHECK(hours BETWEEN 1 AND 12)
);
ALTER TABLE character_item_operation_receipts DROP CONSTRAINT character_item_operation_receipts_action_check;
ALTER TABLE character_item_operation_receipts ADD CONSTRAINT character_item_operation_receipts_action_check CHECK(action IN ('open','buy_senzu','battle_bean','shop_buy','shop_sell','dust_exchange','premium_buy'));

DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,'item',k||suffix,jsonb_build_object(
  'name',label||CASE WHEN suffix='' THEN ' (7 dni)' ELSE ' ('||substr(suffix,2)||' dni)' END,
  'slot','uzytkowy','stackable',true,'requiredLevel',1,'qualityIds',jsonb_build_array('common'),'defaultQualityId','common',
  'sell',0,'sellable',false,'tradeable',false,'base','{}'::jsonb,'description',about)
 FROM (VALUES
  ('buty-odrzutowe','Buty z napędem odrzutowym','+100% do szybkości ruchu (podróże). Na mapie prędkość ma limit.'),
  ('kula-doswiadczenia','Smocza Kula Doświadczenia','+100% doświadczenia z potworów i bossów.'),
  ('smoczy-radar-precyzyjny','Precyzyjny Smoczy Radar','+100% do szansy na łup, także ukryty.'),
  ('umowa-handlarza','Umowa z Handlarzem','Prowizja od wystawiania na targu o połowę mniejsza.')
 ) items(k,label,about), (VALUES (''),('-14'),('-30')) d(suffix);

 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES
 (new_id,'item','magiczna-fasolka','{"name":"Magiczna Fasolka","slot":"uzytkowy","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","sell":0,"sellable":false,"tradeable":false,"base":{},"description":"Od razu kończy odliczanie do wszystkich bossów."}'),
 (new_id,'item','fragmenty-chmurki','{"name":"Fragmenty chmurki","slot":"materiał","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","sell":0,"sellable":false,"tradeable":false,"base":{},"description":"Jeszcze nie wiadomo, do czego posłużą."}');

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
