CREATE TABLE character_high_tower_entries (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 entry_day date NOT NULL,
 PRIMARY KEY (character_id,entry_day)
);

DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published';
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions
 WHERE revision_id=old_id AND NOT (
  (kind='item' AND definition_id='high-tower-chest') OR
  (kind='loot_table' AND definition_id='world_dungeon_completion')
 );
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES
 (new_id,'item','high-tower-chest','{"name":"Skrzynia Wysokiej Wieży","slot":"pozostałe","requiredLevel":1,"stackable":false,"qualityIds":["uncommon"],"defaultQualityId":"uncommon","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/skrzynia-lesnego-wojownika.png","sell":0,"sellable":false}'::jsonb),
 (new_id,'loot_table','world_dungeon_completion','{"rows":[{"itemId":"high-tower-chest","quantity":1,"chancePct":100}]}'::jsonb);
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
