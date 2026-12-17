-- Cząsteczki: liczniki postaci, definicje w kreatorze, drop Zenkai (0,1% z każdego moba) i koszty ulepszeń technik w Zenkai.
CREATE TABLE character_particles (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 particle_id text NOT NULL CHECK (char_length(particle_id) BETWEEN 1 AND 40),
 amount numeric(40,0) NOT NULL DEFAULT 0 CHECK (amount>=0),
 PRIMARY KEY (character_id,particle_id)
);
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES
 (new_id,'combat_rules','particles','{"particles":[
  {"id":"zenkai","name":"Cząsteczki Zenkai","visible":true},
  {"id":"kaio","name":"Cząsteczki Kaio","visible":false},
  {"id":"natura","name":"Energia natury","visible":false},
  {"id":"komorki-ssj","name":"Komórki Super Saiyan","visible":false},
  {"id":"boskie","name":"Boskie cząsteczki","visible":false},
  {"id":"zniszczenia","name":"Cząsteczki zniszczenia","visible":false},
  {"id":"ukryty-potencjal","name":"Ukryty potencjał","visible":false},
  {"id":"diabelskie","name":"Diabelskie cząsteczki","visible":false},
  {"id":"smocze","name":"Smocze cząsteczki","visible":false},
  {"id":"mrozne","name":"Mroźne cząstki","visible":false},
  {"id":"buu","name":"Cząstki Buu","visible":false}]}'::jsonb),
 -- Bez bramki poziomu: Zenkai dropi z każdego moba (boss ma własne wpisy w kreatorze).
 (new_id,'loot_table','world_particles','{"rows":[{"itemId":"particle:zenkai","quantity":1,"chancePct":0.1}]}'::jsonb);
 -- Fala Uderzeniowa: koszt ulepszenia w Zenkai na poziomy 2-5 (jeśli technika ma zapisaną własną progresję).
 UPDATE content_definitions SET data=jsonb_set(data,'{upgrades}',(
  SELECT jsonb_agg(CASE WHEN (s->>'to')::int BETWEEN 2 AND 5 THEN s||jsonb_build_object('particles',jsonb_build_object('zenkai',(ARRAY[500,1500,5000,10000])[(s->>'to')::int-1])) ELSE s END ORDER BY ord)
  FROM jsonb_array_elements(data->'upgrades') WITH ORDINALITY AS t(s,ord)))
  WHERE revision_id=new_id AND kind='technique' AND definition_id='fala_uderzeniowa' AND jsonb_typeof(data->'upgrades')='array' AND jsonb_array_length(data->'upgrades')>0;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
