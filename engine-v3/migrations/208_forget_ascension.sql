-- [c] Zapomnienie wyniesienia: wiersz zostaje z pustą techniką (postać była już wyniesiona w fabule, więc Starszy Kai ją wyniesie).
ALTER TABLE character_ascensions ALTER COLUMN technique_id DROP NOT NULL;

DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES
 (new_id,'item','zapomnienie-wyniesienia',jsonb_build_object(
  'name','Zapomnienie wyniesienia','slot','uzytkowy','stackable',true,'requiredLevel',1,
  'qualityIds',jsonb_build_array('common'),'defaultQualityId','common','base','{}'::jsonb,
  'image','assets/items/zapomnienie-wyniesienia.png','sell',0,'sellable',false,'tradeable',false,
  'description','Usuwa wyniesienie techniki. Nową technikę wyniesie Starszy Kai.'));

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
