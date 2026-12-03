DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published';
 INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES(new_id,'quality_rules','equipment-quality','{"recipes":[{"chance":90,"gold":10000,"materials":[{"id":"smith-upgrade-1","count":5},{"id":"smith-upgrade-2","count":5},{"id":"smith-quality-common","count":1}]},{"chance":70,"gold":30000,"materials":[{"id":"smith-upgrade-1","count":15},{"id":"smith-upgrade-2","count":15},{"id":"smith-quality-rare","count":1}]},{"chance":40,"gold":100000,"materials":[{"id":"smith-upgrade-1","count":30},{"id":"smith-upgrade-2","count":30},{"id":"smith-quality-epic","count":2}]},{"chance":10,"gold":1000000,"materials":[{"id":"smith-upgrade-1","count":100},{"id":"smith-upgrade-2","count":100},{"id":"smith-quality-legendary","count":5}]}]}'::jsonb);
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
