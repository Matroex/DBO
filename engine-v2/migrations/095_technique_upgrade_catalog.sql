-- Retain immutable archived catalogs, seed original rank requirements in a new revision.
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published';
 INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,CASE WHEN kind='technique' AND definition_id='fala_uderzeniowa' AND NOT (data ? 'upgrades') THEN jsonb_set(data,'{upgrades}','[{"to":2,"gold":5000,"kiStat":200,"level":250},{"to":3,"gold":15000,"kiStat":10000,"level":500},{"to":4,"gold":50000,"kiStat":1000000,"level":"G200"},{"to":5,"gold":1000000,"kiStat":100000000,"level":"B50"}]'::jsonb) ELSE data END FROM content_definitions WHERE revision_id=old_id;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
