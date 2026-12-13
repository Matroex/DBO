-- Łowca głów: na guzikach same nazwy; wracają brakujące „Łowca nagród” i „Łowca przygód”, znikają nieruszone „Nowe zlecenie”.
DO $$
DECLARE old_id uuid; new_id uuid; rules jsonb; kept jsonb; added jsonb;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 SELECT data INTO rules FROM content_definitions WHERE revision_id=old_id AND kind='combat_rules' AND definition_id='headhunters';
 IF rules IS NULL THEN RETURN; END IF;
 SELECT COALESCE(jsonb_agg(jsonb_set(q,'{button}',to_jsonb(COALESCE(NULLIF(btrim(split_part(q->>'button',':',1)),''),q->>'button'))) ORDER BY n),'[]')
  INTO kept FROM jsonb_array_elements(rules->'quests') WITH ORDINALITY AS e(q,n)
  WHERE NOT (q->>'button'='Nowe zlecenie: {x}' AND q->>'story'='' AND q->'rewards'='[]'::jsonb);
 SELECT COALESCE(jsonb_agg(d ORDER BY n),'[]') INTO added FROM jsonb_array_elements('[{"id":"lowca-nagrod","button":"Łowca nagród","type":"kills","count":20,"story":"Te potwory dają się we znaki okolicy. Zrób z nimi porządek.","pool":[],"rewards":[]},{"id":"lowca-przygod","button":"Łowca przygód","type":"boss","count":1,"story":"Słyszałem, że pewien boss znów się panoszy. Pokonaj go.","pool":[],"rewards":[]}]'::jsonb) WITH ORDINALITY AS e(d,n)
  WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(kept) q WHERE q->>'id'=d->>'id');
 IF added||kept = rules->'quests' THEN RETURN; END IF;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,CASE WHEN kind='combat_rules' AND definition_id='headhunters' THEN jsonb_set(rules,'{quests}',added||kept) ELSE data END
 FROM content_definitions WHERE revision_id=old_id;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
