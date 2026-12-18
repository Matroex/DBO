-- Każdy numer odpowiada osobnemu przedmiotowi misji i liczbie gwiazdek na ikonie.
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,'item','smocza-kula-'||n,jsonb_build_object(
  'name','Smocza Kula '||n,
  'image','assets/items/smocza-kula-'||n||'.png',
  'slot','quest','stackable',true,'requiredLevel',1,
  'qualityIds',jsonb_build_array('common'),'defaultQualityId','common',
  'base','{}'::jsonb,'sell',0,'sellable',false
 )
 FROM generate_series(1,7) AS balls(n);

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
