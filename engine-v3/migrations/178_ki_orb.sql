-- Kula Energii KI (20a): pięć dawnych „Energii KI” dostaje nazwę kuli i sześć jakości; jedno miejsce wspólne dla PvM i PvP.
CREATE TABLE character_ki_orb_opponents (
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  opponent_id uuid NOT NULL,
  day date NOT NULL,
  uses integer NOT NULL CHECK (uses > 0),
  PRIMARY KEY (character_id, opponent_id, day)
);

DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,
  CASE WHEN kind='item' AND data->>'slot'='energia'
   THEN data||jsonb_build_object('name','Kula Energii KI','qualityIds',jsonb_build_array('common','uncommon','rare','epic','legendary','mythic'))
   ELSE data END
 FROM content_definitions WHERE revision_id=old_id;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;

-- Kula z zestawu PvP: przy dwóch założonych wraca do plecaka, sama zostaje kulą wspólną.
UPDATE inventory_items p SET equipment_slot=NULL,
  bag_slot=(SELECT COALESCE(max(b.bag_slot),-7)+7 FROM inventory_items b WHERE b.character_id=p.character_id)
 WHERE p.equipment_slot='pvp:energia'
   AND EXISTS(SELECT 1 FROM inventory_items m WHERE m.character_id=p.character_id AND m.equipment_slot='main:energia');
UPDATE inventory_items SET equipment_slot='main:energia' WHERE equipment_slot='pvp:energia';
