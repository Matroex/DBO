-- Kaioken: przemiana (technika pasywna) z 5 poziomami, kosztami ulepszeń w cząsteczkach Kaio i dropem cząsteczek Kaio dla posiadaczy techniki.
-- Stan włączonej przemiany w PvM: jedna naraz, do active_until.
CREATE TABLE character_transformation_state (
 character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
 technique_id text NOT NULL CHECK (char_length(technique_id) BETWEEN 1 AND 128),
 active_until timestamptz NOT NULL
);
DO $$
DECLARE old_id uuid; new_id uuid; lvl jsonb; ups jsonb;
BEGIN
 lvl:='[
  {"costKi":500,"costHpPct":10,"statMultiplier":1.5,"damagePct":10,"durationMinutes":60,"durationRounds":5,"cooldownRounds":10,"backlashMultiplier":2},
  {"costKi":1000,"costHpPct":15,"statMultiplier":2,"damagePct":15,"durationMinutes":60,"durationRounds":5,"cooldownRounds":11,"backlashMultiplier":2},
  {"costKi":2000,"costHpPct":20,"statMultiplier":2.5,"damagePct":15,"durationMinutes":60,"durationRounds":5,"cooldownRounds":11,"backlashMultiplier":2},
  {"costKi":4000,"costHpPct":20,"statMultiplier":3,"damagePct":20,"durationMinutes":60,"durationRounds":4,"cooldownRounds":12,"backlashMultiplier":2},
  {"costKi":5000,"costHpPct":25,"statMultiplier":5,"damagePct":25,"durationMinutes":60,"durationRounds":3,"cooldownRounds":12,"backlashMultiplier":3}]'::jsonb;
 ups:='[
  {"to":2,"gold":20000,"kiStat":20000,"level":150,"particles":{"kaio":1000}},
  {"to":3,"gold":50000,"kiStat":50000,"level":160,"particles":{"kaio":5000}},
  {"to":4,"gold":100000,"kiStat":100000,"level":170,"particles":{"kaio":10000}},
  {"to":5,"gold":1000000,"kiStat":200000,"level":180,"particles":{"kaio":15000}}]'::jsonb;
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES
 (new_id,'technique','kaioken',jsonb_build_object('id','kaioken','name','Kaioken','cost',0,'baseDamage',0,'cooldownMs',0,'kind','transformation','formId','kaioken',
  'description','Sekretna technika Kaio, która zwiększa twoją siłę i szybkość, ale obciąża twój organizm.','levels',lvl,'upgrades',ups));
 -- Cząsteczki Kaio dropią (0,1% z każdego moba) tylko dla posiadaczy Kaiokena i wtedy są widoczne na pulpicie.
 UPDATE content_definitions SET data=jsonb_set(data,'{particles}',(SELECT jsonb_agg(CASE WHEN p->>'id'='kaio' THEN p||'{"unlockedBy":"kaioken"}'::jsonb ELSE p END ORDER BY ord) FROM jsonb_array_elements(data->'particles') WITH ORDINALITY AS t(p,ord)))
  WHERE revision_id=new_id AND kind='combat_rules' AND definition_id='particles';
 UPDATE content_definitions SET data=jsonb_set(data,'{rows}',COALESCE(data->'rows','[]'::jsonb)||'[{"itemId":"particle:kaio","quantity":1,"chancePct":0.1}]'::jsonb)
  WHERE revision_id=new_id AND kind='loot_table' AND definition_id='world_particles';
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
