-- Restore the identity required by the fisherman's final quest step.
-- No acquisition source or drop chance is invented.
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 VALUES (new_id,'item','stara-pamiatka-rodzinna','{"name":"Stara Pamiątka Rodzinna","slot":"quest","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"sell":0,"sellable":false}'::jsonb)
 ON CONFLICT(revision_id,kind,definition_id) DO NOTHING;
 UPDATE content_definitions
 SET data=data || '{"image":"assets/items/stara-pamiatka-rodzinna.png"}'::jsonb
 WHERE revision_id=new_id AND kind='item' AND definition_id='stara-pamiatka-rodzinna';
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
