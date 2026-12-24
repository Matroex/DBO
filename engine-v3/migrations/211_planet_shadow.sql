-- Cień na planecie: postać wysłana w trakcie walki uczestniczy w podbojach, a sama dochodzi na planetę po zakończeniu walki.
ALTER TABLE planet_presence ADD COLUMN shadow boolean NOT NULL DEFAULT false;

-- Trigger łapie każde zakończenie walki (wygrana, przegrana, przerwanie, worker) w tej samej transakcji.
CREATE FUNCTION land_planet_shadow() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE planet text;
BEGIN
 -- Ta sama blokada postaci co przy wysyłaniu i odwołaniu: koniec walki i teleport idą po kolei.
 PERFORM id FROM characters WHERE id=NEW.character_id FOR UPDATE;
 UPDATE planet_presence SET shadow=false WHERE character_id=NEW.character_id AND shadow RETURNING planet_id INTO planet;
 IF FOUND THEN
  -- 128,128 = środek mapy planety 8×8 (planetSpawn).
  UPDATE character_world_location SET map_id='planeta-'||planet,position_x=128,position_y=128,position_at=clock_timestamp(),updated_at=clock_timestamp(),encounter_zone=NULL WHERE character_id=NEW.character_id;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER world_battle_lands_planet_shadow AFTER UPDATE OF status ON active_world_battles
 FOR EACH ROW WHEN (OLD.status='running' AND NEW.status<>'running') EXECUTE FUNCTION land_planet_shadow();
