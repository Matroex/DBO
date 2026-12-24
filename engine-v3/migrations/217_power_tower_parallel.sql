-- [51] Wieża Mocy: trening, rozwój duchowy i łowienie równolegle ze wspinaczką (w obie strony) oraz limit jednej wspinaczki w zasadach wieży.
CREATE OR REPLACE FUNCTION prevent_training_during_world_battle() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.status='active' THEN
  PERFORM id FROM characters WHERE id=NEW.character_id FOR UPDATE;
  IF EXISTS (SELECT 1 FROM active_world_battles WHERE character_id=NEW.character_id AND status='running' AND encounter_id<>'power-tower:climb') THEN
   RAISE EXCEPTION 'Training or spirit development unavailable during combat' USING ERRCODE='23514';
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION prevent_world_battle_during_training() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.status='running' AND NEW.encounter_id<>'power-tower:climb' THEN
  PERFORM id FROM characters WHERE id=NEW.character_id FOR UPDATE;
  IF EXISTS (SELECT 1 FROM training_jobs WHERE character_id=NEW.character_id AND status='active') THEN
   RAISE EXCEPTION 'Combat unavailable during active training or spirit development' USING ERRCODE='23514';
  END IF;
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER fishing_blocks_world_battle ON active_world_battles;
CREATE TRIGGER fishing_blocks_world_battle BEFORE INSERT ON active_world_battles FOR EACH ROW WHEN (NEW.status='running' AND NEW.encounter_id<>'power-tower:climb') EXECUTE FUNCTION block_while_fishing();

-- Cień na planecie (211) i koniec wspinaczki w trakcie łowienia: łowiącego nie wolno przenieść, a błąd cofałby rozliczenie wieży.
-- Cień wtedy znika (jak po „Odwołaj”): żaden nie może zostać bez trwającej walki, bo liczyłby się na planecie na stałe.
CREATE OR REPLACE FUNCTION land_planet_shadow() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE planet text;
BEGIN
 -- Ta sama blokada postaci co przy wysyłaniu i odwołaniu: koniec walki i teleport idą po kolei.
 PERFORM id FROM characters WHERE id=NEW.character_id FOR UPDATE;
 IF fishing_active(NEW.character_id) THEN
  DELETE FROM planet_presence WHERE character_id=NEW.character_id AND shadow;
  RETURN NEW;
 END IF;
 UPDATE planet_presence SET shadow=false WHERE character_id=NEW.character_id AND shadow RETURNING planet_id INTO planet;
 IF FOUND THEN
  -- 128,128 = środek mapy planety 8×8 (planetSpawn).
  UPDATE character_world_location SET map_id='planeta-'||planet,position_x=128,position_y=128,position_at=clock_timestamp(),updated_at=clock_timestamp(),encounter_zone=NULL WHERE character_id=NEW.character_id;
 END IF;
 RETURN NEW;
END $$;

-- Limit w opublikowanej treści (nowa rewizja) i otwartych szkicach, żeby był widoczny w kreatorze.
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,CASE WHEN kind='combat_rules' AND definition_id='power_tower' THEN '{"maxHours":12}'::jsonb||data ELSE data END
 FROM content_definitions WHERE revision_id=old_id;
 UPDATE content_definitions SET data='{"maxHours":12}'::jsonb||data
 WHERE kind='combat_rules' AND definition_id='power_tower' AND revision_id IN (SELECT id FROM content_revisions WHERE status='draft' AND id<>new_id);
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
