-- [40a] Techniki: tabela 5 poziomów i rasy w treści gry zamiast wyjątków w kodzie.
-- Fala: te same wartości na każdym poziomie. Działo KI: dotychczasowe wartości z kodu, tylko Demon Mrozu.
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 UPDATE content_definitions d SET data=d.data||jsonb_build_object('levels',(
  SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'costKi',CASE WHEN d.definition_id='dzialo_ki' AND n>1 THEN to_jsonb((ARRAY[0,300,500,1000,5000])[n]) ELSE d.data->'cost' END,
    'baseDamage',CASE WHEN d.definition_id='dzialo_ki' AND n>1 THEN to_jsonb((ARRAY[0,200,500,1000,1500])[n]) ELSE d.data->'baseDamage' END,
    'cooldownMs',COALESCE(d.data->'cooldownMs','20000'::jsonb),
    'cooldownRounds',d.data->'cooldownRounds',
    'durationRounds',1,
    'shots',CASE WHEN d.definition_id='dzialo_ki' THEN (ARRAY[1,2,3,4,7])[n] END)) ORDER BY n)
  FROM generate_series(1,5) AS n))
  ||CASE WHEN d.definition_id='dzialo_ki' THEN '{"races":["demon-mrozu"],"singleTarget":true,"kiAttackFactor":0.5}'::jsonb ELSE '{}'::jsonb END
 WHERE d.revision_id=new_id AND d.kind='technique' AND d.definition_id IN ('fala_uderzeniowa','dzialo_ki') AND NOT d.data ? 'levels';

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
