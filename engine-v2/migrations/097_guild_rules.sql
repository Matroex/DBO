DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published';
 INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES(new_id,'combat_rules','guild_rules','{"creation":{"gold":10000000,"zeni":30},"planetCost":200,"baseCapacity":50,"buildings":{"hq":{"cost":20,"maxLevel":50,"bonus":2},"command":{"cost":20,"maxLevel":50,"bonus":1},"wars":{"cost":20,"maxLevel":5,"bonus":1},"training":{"cost":20,"maxLevel":50,"bonus":1},"education":{"cost":20,"maxLevel":50,"bonus":10},"smith":{"cost":20,"maxLevel":50,"bonus":1},"pantry":{"cost":20,"maxLevel":50,"bonus":0.1},"spirit":{"cost":20,"maxLevel":50,"bonus":0.1},"beds":{"cost":20,"maxLevel":50,"bonus":1},"arena":{"cost":20,"maxLevel":50,"bonus":0.1}}}'::jsonb) ON CONFLICT DO NOTHING;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
