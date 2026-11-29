ALTER TABLE character_smith_progress DROP CONSTRAINT character_smith_progress_experience_check;
ALTER TABLE character_smith_progress ADD CHECK(experience>=0);
ALTER TABLE smith_experience_awards DROP CONSTRAINT smith_experience_awards_gained_check;
-- PostgreSQL names a multi-column CHECK at table level; locate the exact legacy rule.
DO $$
DECLARE constraint_name text;
BEGIN
 SELECT conname INTO STRICT constraint_name FROM pg_constraint
 WHERE conrelid='smith_experience_awards'::regclass AND contype='c'
 AND pg_get_constraintdef(oid) LIKE '%total_after%'
 AND pg_get_constraintdef(oid) LIKE '%4350%';
 EXECUTE format('ALTER TABLE smith_experience_awards DROP CONSTRAINT %I',constraint_name);
END $$;
ALTER TABLE smith_experience_awards ADD CHECK(gained>=0);
ALTER TABLE smith_experience_awards ADD CHECK(total_after>=gained);
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published';
 INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES(new_id,'smith_rules','profession','{"maxLevel":30,"experiencePerLevel":10,"upgradeCheckpoint":{"level":20,"chance":10},"qualityCheckpoint":{"level":30,"chance":10},"experienceCheckpoint":{"level":15,"bonus":2},"rewardBandLevels":[10,20],"craftExperience":[{"1":[2,1],"100":[3,1],"250":[4,2],"500":[6,3]},{"1":[1,0],"100":[2,1],"250":[3,1],"500":[5,2]},{"1":[0,0],"100":[1,0],"250":[2,1],"500":[4,2]}],"qualityExperience":[[[4,2],[6,4],[8,6],[10,8]],[[2,0],[4,2],[6,4],[10,8]],[[1,0],[2,0],[5,2],[10,8]]]}'::jsonb);
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
