-- Serialize activity transitions against the same character row.
CREATE FUNCTION prevent_training_during_world_battle() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.status='active' THEN
  PERFORM id FROM characters WHERE id=NEW.character_id FOR UPDATE;
  IF EXISTS (SELECT 1 FROM active_world_battles WHERE character_id=NEW.character_id AND status='running') THEN
   RAISE EXCEPTION 'Training or spirit development unavailable during combat' USING ERRCODE='23514';
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER training_world_battle_guard BEFORE INSERT OR UPDATE OF status,character_id ON training_jobs FOR EACH ROW EXECUTE FUNCTION prevent_training_during_world_battle();
CREATE FUNCTION prevent_world_battle_during_training() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.status='running' THEN
  PERFORM id FROM characters WHERE id=NEW.character_id FOR UPDATE;
  IF EXISTS (SELECT 1 FROM training_jobs WHERE character_id=NEW.character_id AND status='active') THEN
   RAISE EXCEPTION 'Combat unavailable during active training or spirit development' USING ERRCODE='23514';
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER world_battle_training_guard BEFORE INSERT OR UPDATE OF status,character_id ON active_world_battles FOR EACH ROW EXECUTE FUNCTION prevent_world_battle_during_training();
