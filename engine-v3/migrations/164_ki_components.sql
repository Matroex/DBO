DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,'item',slug,jsonb_build_object(
  'name',label,'slot',slot,'description',description,'stackable',true,'requiredLevel',1,
  'image','assets/items/'||slug||'.webp','qualityIds',jsonb_build_array('common'),
  'defaultQualityId','common','base','{}'::jsonb,'sell',0,'sellable',false
 )
 FROM (VALUES
  ('ki-remnants','Pozostałości KI','materiał','Odłamki, w których wciąż tli się energia KI.'),
  ('ki-saturation','Nasycenie KI','materiał','Fiolka nasycona skoncentrowaną energią KI.'),
  ('ki-siphon','Wyssanie KI','uzytkowy','Narzędzie do wyciągania energii KI.'),
  ('ki-pure-fragment','Cząstka czystej KI','materiał','Cząstka energii KI pozbawiona zanieczyszczeń.')
 ) AS parts(slug,label,slot,description);

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
