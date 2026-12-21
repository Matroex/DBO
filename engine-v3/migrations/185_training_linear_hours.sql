-- Trening: baza × godziny + baza × 0,1 × (godziny − 1). Pole hourMultiplier to teraz mnożnik każdej kolejnej godziny (1,1).
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 -- Także otwarte szkice, żeby ich publikacja nie przywróciła starej wartości.
 UPDATE content_definitions SET data=data||'{"hourMultiplier":1.1}'::jsonb
  WHERE kind='combat_rules' AND definition_id='training'
  AND (revision_id=new_id OR revision_id IN (SELECT id FROM content_revisions WHERE status='draft' AND id<>new_id));
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
