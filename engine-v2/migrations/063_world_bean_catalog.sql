-- Restore missing legacy loot definitions without changing drop rates.
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published';
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES
 (new_id,'item','zen-bean-red','{"name":"Czerwona Fasolka Zen","slot":"quest","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"image":"assets/items/fasolka-zen-red.png","sell":0,"sellable":false}'::jsonb),
 (new_id,'item','zen-bean-blue','{"name":"Niebieska Fasolka Zen","slot":"quest","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{},"image":"assets/items/fasolka-zen-blue.png","sell":0,"sellable":false}'::jsonb)
 ON CONFLICT(revision_id,kind,definition_id) DO NOTHING;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
