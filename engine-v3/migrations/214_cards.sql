-- [57a] Karty DBOIdle: album, przedmioty i zasady. System startuje wyłączony i z pustą listą kart; włącza go właściciel w kreatorze.
CREATE TABLE character_cards (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 card_id text NOT NULL,
 normal integer NOT NULL DEFAULT 0 CHECK(normal>=0),
 holo integer NOT NULL DEFAULT 0 CHECK(holo>=0),
 -- Kopie z przypisanych przedmiotów (część normal/holo): nie można ich wystawić na targ.
 bound_normal integer NOT NULL DEFAULT 0 CHECK(bound_normal BETWEEN 0 AND normal),
 bound_holo integer NOT NULL DEFAULT 0 CHECK(bound_holo BETWEEN 0 AND holo),
 PRIMARY KEY(character_id,card_id),
 -- Zdobyta karta zostaje w albumie na zawsze.
 CHECK(normal+holo>=1)
);
ALTER TABLE character_item_operation_receipts DROP CONSTRAINT character_item_operation_receipts_action_check;
ALTER TABLE character_item_operation_receipts ADD CONSTRAINT character_item_operation_receipts_action_check CHECK(action IN ('open','buy_senzu','battle_bean','shop_buy','shop_sell','dust_exchange','premium_buy','box_pack','box_open','fishing','mark','mark_trade','card_holo','card_destroy'));

DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,'item',v.id,jsonb_build_object('name',v.name,'slot','uzytkowy','image','assets/items/'||v.id||'.png',
  'base','{}'::jsonb,'stackable',true,'sellable',false,'sell',0,'qualityIds',jsonb_build_array('common'),'defaultQualityId','common','requiredLevel',1,
  'description',v.description)
 FROM (VALUES
  ('karta-dbo','Karta DBOIdle','Kliknij prawym przyciskiem i otwórz: jedna losowa karta trafi do albumu.'),
  ('booster-dbo','Booster DBOIdle','Paczka 10 losowych kart, w tym co najmniej jedna Very Rare albo Super Rare. Karty trafiają do albumu.'),
  ('booster-holo-dbo','Booster Holo DBOIdle','Paczka 10 losowych kart Holo, w tym co najmniej jedna Very Rare albo Super Rare. Karty trafiają do albumu.')
 ) v(id,name,description);

 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES(new_id,'combat_rules','card_rules',jsonb_build_object(
  'enabled',false,'dropPct',0.1,
  'rarityWeights',jsonb_build_object('common',50,'uncommon',28,'rare',14,'very_rare',6.5,'super_rare',1.5),
  'boosterTopWeights',jsonb_build_object('very_rare',80,'super_rare',20),
  'dust',jsonb_build_object('common',5,'uncommon',15,'rare',50,'very_rare',200,'super_rare',1000),
  'holoMultiplier',10,'cards','[]'::jsonb));

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
