-- Wartość bazowa treningu = 5 × poziom + wartość kluczowa (najwyższa osiągnięta setka). Kod liczy setki sam, tu ustawiamy mnożnik poziomu 5 i zerujemy stałe dodatki ciała i ducha.
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 UPDATE content_definitions SET data=data||'{"levelFactor":5,"bodyBase":0,"soulBase":0}'::jsonb
  WHERE revision_id=new_id AND kind='combat_rules' AND definition_id='training';
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
