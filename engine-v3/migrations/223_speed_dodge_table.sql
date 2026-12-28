-- [46c] Unik z szybkości według przewagi procentowej obrońcy zamiast progu i dzielnika; progi ustawia kreator.
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 UPDATE content_definitions SET data=(data-'dodgeThreshold'-'speedPerDodgePct')||'{"speedDodgePct100":50,"speedDodgePct200":75,"speedDodgePct300":80,"speedDodgePct400":85,"speedDodgePct500":90}'::jsonb
  WHERE revision_id=new_id AND kind='combat_rules' AND definition_id='hit';
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
