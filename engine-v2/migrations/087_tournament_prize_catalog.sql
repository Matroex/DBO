-- Restore original tournament reward identities; chest contents remain unspecified.
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published';
 INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES
 (new_id,'item','turniej-skrzynka-mala','{"name":"Mała skrzynka turniejowa","slot":"uzytkowy","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/turniej-skrzynka-mala.png","description":"Nagroda za zwycięstwo w turnieju poziomów 1–20. Zawartość do ustalenia.","sell":0,"sellable":false}'::jsonb),
 (new_id,'item','turniej-skrzynka-srednia','{"name":"Średnia skrzynka turniejowa","slot":"uzytkowy","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/turniej-skrzynka-srednia.png","description":"Nagroda za zwycięstwo w turnieju poziomów 21–50. Zawartość do ustalenia.","sell":0,"sellable":false}'::jsonb),
 (new_id,'item','turniej-skrzynka-duza','{"name":"Duża skrzynka turniejowa","slot":"uzytkowy","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/turniej-skrzynka-duza.png","description":"Nagroda za zwycięstwo w turnieju poziomów 51–100. Zawartość do ustalenia.","sell":0,"sellable":false}'::jsonb)
 ON CONFLICT DO NOTHING;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
