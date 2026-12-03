ALTER TABLE arena_selections DROP CONSTRAINT arena_selections_refreshes_check;
ALTER TABLE arena_selections ADD CONSTRAINT arena_selections_refreshes_check CHECK(refreshes BETWEEN 0 AND 100);
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published';
 INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES(new_id,'combat_rules','competitive_rules','{"arena":{"fightLimit":10,"refreshLimit":2,"cooldownMinutes":30,"fameBand":100,"fameTransfer":10},"tournament":{"fee":10000,"goldReward":50000,"categories":{"1-20":{"premium":5,"chest":"turniej-skrzynka-mala"},"21-50":{"premium":10,"chest":"turniej-skrzynka-srednia"},"51-100":{"premium":13,"chest":"turniej-skrzynka-duza"}}}}'::jsonb) ON CONFLICT DO NOTHING;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
