-- Saiyan dołącza do losowania bonusów „Obrażenia przeciwko / Redukcja obrażeń od ras” w opublikowanych pulach zwojów i czipów.
-- Wcześniej wylosowane bonusy pozostają ważne.
CREATE FUNCTION pg_temp.add_saiyan(arr jsonb) RETURNS jsonb LANGUAGE sql AS $f$
 SELECT COALESCE(jsonb_agg(x ORDER BY ord),'[]'::jsonb) FROM (
  SELECT v AS x, ord*2 AS ord FROM jsonb_array_elements(arr) WITH ORDINALITY a(v,ord)
  UNION ALL
  SELECT to_jsonb(replace(v#>>'{}','majin','saiyan')), ord*2+1 FROM jsonb_array_elements(arr) WITH ORDINALITY a(v,ord)
  WHERE v#>>'{}' IN ('raceDamage_majin','raceReduction_majin','fixed_raceDamage_majin') AND NOT arr ? replace(v#>>'{}','majin','saiyan')
 ) q
$f$;
CREATE FUNCTION pg_temp.add_saiyan_catalog(c jsonb) RETURNS jsonb LANGUAGE sql AS $f$
 SELECT COALESCE(jsonb_object_agg(k,pg_temp.add_saiyan(v)),'{}'::jsonb) FROM jsonb_each(c) e(k,v)
$f$;
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 UPDATE content_definitions SET data=jsonb_set(jsonb_set(data,'{plans}',pg_temp.add_saiyan_catalog(data->'plans')),'{chips}',pg_temp.add_saiyan_catalog(data->'chips'))
 WHERE revision_id=new_id AND kind='plan_rules' AND definition_id='equipment-plans';

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
