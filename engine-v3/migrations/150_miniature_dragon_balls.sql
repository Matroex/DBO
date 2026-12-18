-- Osobna tabela serwerowa: bez progu poziomu world_hidden i bez premii do łupu.
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES
 (new_id,'item','miniaturowe-smocze-kule','{
  "name":"Miniaturowe Smocze Kule","slot":"uzytkowy","stackable":true,"requiredLevel":1,
  "qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,
  "image":"assets/items/miniaturowe-smocze-kule.png",
  "description":"Siedem miniaturowych kul. Ich moc jeszcze się nie przebudziła."
 }'::jsonb),
 (new_id,'loot_table','world_miniature','{"rows":[{"itemId":"miniaturowe-smocze-kule","quantity":1,"chancePct":0.01}]}'::jsonb);
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
