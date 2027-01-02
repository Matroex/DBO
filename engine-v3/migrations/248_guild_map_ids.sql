-- Tylko postacie fizycznie obecne na planecie podboju. Cień czeka w miejscu walki.
-- origin_map_id może wskazywać fabularną planetę o tym samym starym ID.
UPDATE character_world_location l
 SET map_id='guild-conquest-'||p.planet_id
 FROM planet_presence p
 WHERE p.character_id=l.character_id AND NOT p.shadow AND l.map_id='planeta-'||p.planet_id;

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
  UPDATE character_world_location SET map_id='guild-conquest-'||planet,position_x=128,position_y=128,position_at=clock_timestamp(),updated_at=clock_timestamp(),encounter_zone=NULL WHERE character_id=NEW.character_id;
 END IF;
 RETURN NEW;
END $$;
