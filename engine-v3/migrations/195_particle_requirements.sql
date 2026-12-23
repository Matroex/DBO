-- [40d] Cząsteczki wymagane do ulepszeń: każda ma drop z mobów (start 0,1%), a o tym, kto ją widzi i zbiera,
-- decydują techniki postaci. Zenkai traci „widoczna zawsze”. Liczniki graczy zostają bez zmian.
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 -- Zenkai i Kaio mają już swoje wiersze (albo administrator je usunął), więc ich nie ruszamy.
 UPDATE content_definitions t SET data=jsonb_set(t.data,'{rows}',COALESCE(t.data->'rows','[]'::jsonb)||COALESCE((
  SELECT jsonb_agg(jsonb_build_object('itemId','particle:'||(p->>'id'),'quantity',1,'chancePct',0.1) ORDER BY ord)
  FROM content_definitions d,jsonb_array_elements(d.data->'particles') WITH ORDINALITY AS x(p,ord)
  WHERE d.revision_id=new_id AND d.kind='combat_rules' AND d.definition_id='particles' AND p->>'id' NOT IN ('zenkai','kaio')
   AND NOT COALESCE(t.data->'rows','[]'::jsonb) @> jsonb_build_array(jsonb_build_object('itemId','particle:'||(p->>'id')))
 ),'[]'::jsonb))
  WHERE t.revision_id=new_id AND t.kind='loot_table' AND t.definition_id='world_particles';

 UPDATE content_definitions SET data=jsonb_set(data,'{particles}',(SELECT jsonb_agg(CASE WHEN p->>'id'='zenkai' THEN p||'{"visible":false}'::jsonb ELSE p END ORDER BY ord) FROM jsonb_array_elements(data->'particles') WITH ORDINALITY AS t(p,ord)))
  WHERE revision_id=new_id AND kind='combat_rules' AND definition_id='particles' AND jsonb_array_length(data->'particles')>0;

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
