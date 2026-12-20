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
  'name','KI '||label,'slot','energia-ki','stackable',false,'requiredLevel',1,
  'image','assets/items/energia-ki-'||slug||'-dormant.webp',
  'qualityIds',jsonb_build_array('dormant','common','uncommon','rare','epic','legendary','mythic'),'defaultQualityId','dormant',
  'base','{}'::jsonb,'sell',0,'sellable',false,'tradeable',false
 )
 FROM (VALUES ('ataku','Ataku'),('mocy','Mocy'),('ducha','Ducha'),('mistrzostwa','Mistrzostwa'),
              ('boga','Boga'),('zniszczenia','Zniszczenia'),('demonow','Demonów'),('zaswiatow','Zaświatów')) AS families(slug,label);

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
