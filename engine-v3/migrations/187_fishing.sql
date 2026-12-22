-- Łowienie ryb (task [34]).
CREATE TABLE character_fishing (
 character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
 rod_id uuid,
 bait text,
 unlocked_at timestamptz NOT NULL DEFAULT now()
);
-- Jedno łowienie na postać: trwa do ends_at, potem czeka na „Odbierz” i wtedy wiersz znika.
CREATE TABLE fishing_sessions (
 character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
 rod_id uuid NOT NULL,
 starts_at timestamptz NOT NULL,
 ends_at timestamptz NOT NULL,
 setup jsonb NOT NULL,
 state jsonb NOT NULL
);
CREATE FUNCTION fishing_active(uuid) RETURNS boolean LANGUAGE sql VOLATILE AS $$
 SELECT EXISTS(SELECT 1 FROM fishing_sessions WHERE character_id=$1 AND ends_at>clock_timestamp())
$$;
-- W trakcie łowienia nie można walczyć, podróżować ani trenować i nikt nie może zaatakować.
-- Pilnuje tego baza, więc żadna ścieżka serwera tego nie ominie.
CREATE FUNCTION block_while_fishing() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF fishing_active(NEW.character_id) THEN RAISE EXCEPTION 'fishing_active' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER fishing_blocks_training BEFORE INSERT ON training_jobs FOR EACH ROW WHEN (NEW.status='active') EXECUTE FUNCTION block_while_fishing();
CREATE TRIGGER fishing_blocks_world_battle BEFORE INSERT ON active_world_battles FOR EACH ROW WHEN (NEW.status='running') EXECUTE FUNCTION block_while_fishing();
CREATE TRIGGER fishing_blocks_tower BEFORE INSERT ON character_tower_sessions FOR EACH ROW EXECUTE FUNCTION block_while_fishing();
CREATE TRIGGER fishing_blocks_duel BEFORE INSERT ON battle_records FOR EACH ROW WHEN (NEW.mode IN ('story','pvp')) EXECUTE FUNCTION block_while_fishing();
CREATE TRIGGER fishing_blocks_travel BEFORE INSERT ON character_travel FOR EACH ROW EXECUTE FUNCTION block_while_fishing();
CREATE TRIGGER fishing_blocks_movement BEFORE UPDATE ON character_world_location FOR EACH ROW
 WHEN (OLD.map_id IS DISTINCT FROM NEW.map_id OR OLD.position_x IS DISTINCT FROM NEW.position_x OR OLD.position_y IS DISTINCT FROM NEW.position_y)
 EXECUTE FUNCTION block_while_fishing();
CREATE FUNCTION block_attack_on_fisher() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF fishing_active(NEW.defender_id) THEN RAISE EXCEPTION 'fishing_target' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER fishing_blocks_attack BEFORE INSERT ON pvp_map_fights FOR EACH ROW EXECUTE FUNCTION block_attack_on_fisher();
-- Wędki użytej w trwającym łowieniu nie można sprzedać, wystawić, schować ani zniszczyć.
CREATE FUNCTION keep_fishing_rod() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM fishing_sessions WHERE character_id=OLD.character_id AND rod_id=OLD.id AND ends_at>clock_timestamp()) THEN
  RAISE EXCEPTION 'fishing_active' USING ERRCODE='23514';
 END IF;
 RETURN OLD;
END $$;
CREATE TRIGGER fishing_keeps_rod BEFORE DELETE ON inventory_items FOR EACH ROW EXECUTE FUNCTION keep_fishing_rod();
ALTER TABLE character_item_operation_receipts DROP CONSTRAINT character_item_operation_receipts_action_check;
ALTER TABLE character_item_operation_receipts ADD CONSTRAINT character_item_operation_receipts_action_check CHECK(action IN ('open','buy_senzu','battle_bean','shop_buy','shop_sell','dust_exchange','premium_buy','box_pack','box_open','fishing'));

DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES
 (new_id,'item','wedka','{"name":"Wędka","slot":"wedka","stackable":false,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,"tradeable":true,"description":"Wybierz ją w Aktywności → Łowiectwo. Punkty za udane połowy pozwalają ją ulepszać do +10."}'),
 (new_id,'item','przyneta-robaki','{"name":"Robaki","slot":"materiał","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,"tradeable":true,"description":"Przynęta na ryby. +10% do szansy na branie, +5% do rzadkiego połowu."}'),
 (new_id,'item','przyneta-drobne-ryby','{"name":"Drobne ryby","slot":"materiał","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,"tradeable":true,"description":"Przynęta na ryby. +8% do szansy na branie, +3% do rzadkiego połowu."}'),
 (new_id,'item','przyneta-mieszanka','{"name":"Mieszanka","slot":"materiał","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,"tradeable":true,"description":"Przynęta na ryby. +6% do szansy na branie, +2% do rzadkiego połowu."}'),
 (new_id,'item','przyneta-kukurydza','{"name":"Kukurydza","slot":"materiał","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,"tradeable":true,"description":"Przynęta na ryby. +5% do szansy na branie, +1% do rzadkiego połowu."}'),
 (new_id,'item','ryba-karp','{"name":"Karp","slot":"materiał","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,"tradeable":true,"description":"Surowa ryba. Można ją zabić."}'),
 (new_id,'item','zabita-karp','{"name":"Zabity karp","slot":"materiał","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,"tradeable":false,"description":"Nadaje się już tylko do usmażenia."}'),
 (new_id,'item','smazona-karp','{"name":"Smażony karp","slot":"uzytkowy","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,"tradeable":true,"description":"+5% doświadczenia z potworów przez 60 minut. Kolejne użycie wydłuża czas."}'),
 (new_id,'item','ryba-sum','{"name":"Sum","slot":"materiał","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,"tradeable":true,"description":"Surowa ryba. Można ją zabić."}'),
 (new_id,'item','zabita-sum','{"name":"Zabity sum","slot":"materiał","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,"tradeable":false,"description":"Nadaje się już tylko do usmażenia."}'),
 (new_id,'item','smazona-sum','{"name":"Smażony sum","slot":"uzytkowy","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,"tradeable":true,"description":"+10% złota z potworów przez 60 minut. Kolejne użycie wydłuża czas."}'),
 (new_id,'item','ryba-pstrag','{"name":"Pstrąg","slot":"materiał","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,"tradeable":true,"description":"Surowa ryba. Można ją zabić."}'),
 (new_id,'item','zabita-pstrag','{"name":"Zabity pstrąg","slot":"materiał","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,"tradeable":false,"description":"Nadaje się już tylko do usmażenia."}'),
 (new_id,'item','smazona-pstrag','{"name":"Smażony pstrąg","slot":"uzytkowy","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,"tradeable":true,"description":"+3% do wyniku rozpoczynanych treningów przez 60 minut. Kolejne użycie wydłuża czas."}'),
 (new_id,'item','ryba-szczupak','{"name":"Szczupak","slot":"materiał","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,"tradeable":true,"description":"Surowa ryba. Można ją zabić."}'),
 (new_id,'item','zabita-szczupak','{"name":"Zabity szczupak","slot":"materiał","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,"tradeable":false,"description":"Nadaje się już tylko do usmażenia."}'),
 (new_id,'item','smazona-szczupak','{"name":"Smażony szczupak","slot":"uzytkowy","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,"tradeable":true,"description":"+5% do szansy na zwykły łup przez 60 minut. Kolejne użycie wydłuża czas."}'),
 (new_id,'item','osci','{"name":"Ości","slot":"materiał","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,"tradeable":true,"description":"Zostały po rybie."}'),
 (new_id,'item','malz','{"name":"Małż","slot":"materiał","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,"tradeable":true,"description":"Rzadki połów. Otwórz go w panelu Łowiectwo."}'),
 (new_id,'item','perla','{"name":"Perła","slot":"materiał","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,"tradeable":true,"description":"Znaleziona w małżu. Jeszcze nie ma zastosowania."}'),
 (new_id,'item','perla-bogow','{"name":"Perła bogów","slot":"materiał","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,"tradeable":true,"description":"Znaleziona w małżu. Jeszcze nie ma zastosowania."}'),
 (new_id,'item','perla-zniszczenia','{"name":"Perła zniszczenia","slot":"materiał","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,"tradeable":true,"description":"Znaleziona w małżu. Jeszcze nie ma zastosowania."}'),
 (new_id,'item','perla-smoka','{"name":"Perła smoka","slot":"materiał","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,"tradeable":true,"description":"Znaleziona w małżu. Jeszcze nie ma zastosowania."}'),
 (new_id,'combat_rules','fishing','{"greeting":"Witaj nad wodą! Masz tu swoją pierwszą wędkę. Przynęty kupisz w Aktywności → Łowiectwo.","rodPrice":1000000,"baits":[{"itemId":"przyneta-robaki","price":500,"catchPct":10,"rarePct":5},{"itemId":"przyneta-drobne-ryby","price":350,"catchPct":8,"rarePct":3},{"itemId":"przyneta-mieszanka","price":200,"catchPct":6,"rarePct":2},{"itemId":"przyneta-kukurydza","price":100,"catchPct":5,"rarePct":1}],"catchPct":[5,10,15,20,25,30,35,40,45,50,60],"rarePct":[1,5,10,15,20,25,30,35,40,45,50],"upgradePct":[90,80,70,60,50,40,35,30,25,20],"upgradePoints":[30,60,90,120,150,180,210,240,270,300],"fish":[{"rawId":"ryba-karp","deadId":"zabita-karp","friedId":"smazona-karp","weight":40,"stat":"xp","value":5,"minutes":60},{"rawId":"ryba-sum","deadId":"zabita-sum","friedId":"smazona-sum","weight":30,"stat":"gold","value":10,"minutes":60},{"rawId":"ryba-pstrag","deadId":"zabita-pstrag","friedId":"smazona-pstrag","weight":20,"stat":"training","value":3,"minutes":60},{"rawId":"ryba-szczupak","deadId":"zabita-szczupak","friedId":"smazona-szczupak","weight":10,"stat":"drop","value":5,"minutes":60}],"kill":{"fish":70,"bones":25,"shell":5},"shell":[{"itemId":null,"weight":40},{"itemId":"perla","weight":25},{"itemId":"perla-bogow","weight":10},{"itemId":"perla-zniszczenia","weight":8},{"itemId":"perla-smoka","weight":7},{"itemId":"lost-enhancement-scroll","weight":4},{"itemId":"smocze-zyczenie","weight":3},{"itemId":"miniaturowe-smocze-kule","weight":3}]}')
 ON CONFLICT DO NOTHING;
 -- Także otwarte szkice, żeby ich publikacja nie usunęła nowych definicji.
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT r.id,d.kind,d.definition_id,d.data FROM content_revisions r
 JOIN content_definitions d ON d.revision_id=new_id AND (d.definition_id=ANY(ARRAY['wedka','przyneta-robaki','przyneta-drobne-ryby','przyneta-mieszanka','przyneta-kukurydza','ryba-karp','zabita-karp','smazona-karp','ryba-sum','zabita-sum','smazona-sum','ryba-pstrag','zabita-pstrag','smazona-pstrag','ryba-szczupak','zabita-szczupak','smazona-szczupak','osci','malz','perla','perla-bogow','perla-zniszczenia','perla-smoka','fishing']))
 WHERE r.status='draft' AND r.id<>new_id
 ON CONFLICT DO NOTHING;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
