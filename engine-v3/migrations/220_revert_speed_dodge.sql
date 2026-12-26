-- Cofnięcie [46]: unik z szybkości wraca do progu i dzielnika. Wartości z najbliższej wcześniejszej rewizji,
-- która je miała (to ustawienia właściciela sprzed migracji 213), a bez niej z migracji 008.
DO $$
DECLARE old_id uuid; new_id uuid; dodge jsonb;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 WITH RECURSIVE line AS (
  SELECT id,parent_revision_id,0 AS depth FROM content_revisions WHERE id=old_id
  UNION ALL SELECT r.id,r.parent_revision_id,line.depth+1 FROM content_revisions r JOIN line ON r.id=line.parent_revision_id)
 SELECT jsonb_build_object('dodgeThreshold',d.data->'dodgeThreshold','speedPerDodgePct',d.data->'speedPerDodgePct') INTO dodge
  FROM line JOIN content_definitions d ON d.revision_id=line.id AND d.kind='combat_rules' AND d.definition_id='hit'
  WHERE d.data ?& array['dodgeThreshold','speedPerDodgePct'] ORDER BY line.depth LIMIT 1;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 -- Starszych szkiców nie ruszamy: ich publikację i tak odrzuca content_revision_conflict.
 UPDATE content_definitions SET data=(data-array['speedDodgePct100','speedDodgePct200','speedDodgePct300','speedDodgePct400','speedDodgePct500','reductionCurveK'])
   ||COALESCE(dodge,'{"dodgeThreshold":1000000,"speedPerDodgePct":10000}'::jsonb)
  WHERE revision_id=new_id AND kind='combat_rules' AND definition_id='hit';
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
