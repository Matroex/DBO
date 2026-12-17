-- Nowy wzór treningu: 1 h = wartość bazowa, dłużej = bazowa + bazowa × godziny (hourMultiplier = 1 zamiast 1,5 za każdą kolejną godzinę).
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 UPDATE content_definitions SET data=jsonb_set(data,'{hourMultiplier}','1'::jsonb)
  WHERE revision_id=new_id AND kind='combat_rules' AND definition_id='training';
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
