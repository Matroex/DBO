-- Preserve the Forest Warrior chest reward from the original catalog.
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published';
 IF EXISTS (SELECT 1 FROM content_definitions WHERE revision_id=old_id AND kind='item' AND definition_id='george') THEN
  RETURN;
 END IF;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES
 (new_id,'item','george','{"name":"George","slot":"materiał","stackable":false,"requiredLevel":1,"qualityIds":["common"],"base":{},"image":"assets/items/george.gif","description":"Ziomek zajebał Ci łup ze skrzyni. No i cały loot poszedł się jebać.","sell":0,"sellable":false}'::jsonb);
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
