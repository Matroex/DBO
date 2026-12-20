DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,'item','energia-ki-'||slug,jsonb_build_object(
  'name','Energia KI – '||label,'slot','energia','stackable',false,'requiredLevel',1,
  'image','assets/items/energia-ki-'||slug||'-01.webp',
  'qualityIds',jsonb_build_array('common'),'defaultQualityId','common',
  'base','{}'::jsonb,'sell',0,'sellable',false,'tradeable',false
 )
 FROM (VALUES ('niebieska','Niebieska'),('czerwona','Czerwona'),('zielona','Zielona'),
              ('biala','Biała'),('ciemnofioletowa','Ciemnofioletowa')) AS colors(slug,label);

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
