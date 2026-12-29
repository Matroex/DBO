-- [T-004] Stroje PvP Nameczan, Majinów i Demonów Mrozu. Statystyki, wzrost i jakości kopiowane z bieżących
-- przedmiotów Saiyan (także zmienionych w kreatorze), w opublikowanej rewizji i w otwartych szkicach.
-- Skrzynie i sklepy: obok każdej pozycji Saiyan dochodzą trzy rasowe z tą samą wagą lub ceną.
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT d.revision_id,'item',v.slug,d.data||jsonb_build_object('name',v.name,'requiredRace',v.race,'image','assets/items/'||v.slug||'.png')
 FROM (VALUES
  ('pvp-nameczanin-1-zbroja','nameczanin',1,'zbroja','Zbroja Młodych Nameczan'),
  ('pvp-nameczanin-1-rekawice','nameczanin',1,'rekawice','Rękawice Młodych Nameczan'),
  ('pvp-nameczanin-1-pas','nameczanin',1,'pas','Pas Młodych Nameczan'),
  ('pvp-nameczanin-1-opaska','nameczanin',1,'opaska','Opaska Młodych Nameczan'),
  ('pvp-nameczanin-100-zbroja','nameczanin',100,'zbroja','Zbroja Wojowników z Namek'),
  ('pvp-nameczanin-100-rekawice','nameczanin',100,'rekawice','Rękawice Wojowników z Namek'),
  ('pvp-nameczanin-100-pas','nameczanin',100,'pas','Pas Wojowników z Namek'),
  ('pvp-nameczanin-100-opaska','nameczanin',100,'opaska','Opaska Wojowników z Namek'),
  ('pvp-nameczanin-200-zbroja','nameczanin',200,'zbroja','Zbroja Strażników Wioski'),
  ('pvp-nameczanin-200-rekawice','nameczanin',200,'rekawice','Rękawice Strażników Wioski'),
  ('pvp-nameczanin-200-pas','nameczanin',200,'pas','Pas Strażników Wioski'),
  ('pvp-nameczanin-200-opaska','nameczanin',200,'opaska','Opaska Strażników Wioski'),
  ('pvp-nameczanin-300-zbroja','nameczanin',300,'zbroja','Zbroja Klanu Smoka'),
  ('pvp-nameczanin-300-rekawice','nameczanin',300,'rekawice','Rękawice Klanu Smoka'),
  ('pvp-nameczanin-300-pas','nameczanin',300,'pas','Pas Klanu Smoka'),
  ('pvp-nameczanin-300-opaska','nameczanin',300,'opaska','Opaska Klanu Smoka'),
  ('pvp-nameczanin-400-zbroja','nameczanin',400,'zbroja','Zbroja Starszyzny Namek'),
  ('pvp-nameczanin-400-rekawice','nameczanin',400,'rekawice','Rękawice Starszyzny Namek'),
  ('pvp-nameczanin-400-pas','nameczanin',400,'pas','Pas Starszyzny Namek'),
  ('pvp-nameczanin-400-opaska','nameczanin',400,'opaska','Opaska Starszyzny Namek'),
  ('pvp-nameczanin-500-zbroja','nameczanin',500,'zbroja','Zbroja Super Nameczanina'),
  ('pvp-nameczanin-500-rekawice','nameczanin',500,'rekawice','Rękawice Super Nameczanina'),
  ('pvp-nameczanin-500-pas','nameczanin',500,'pas','Pas Super Nameczanina'),
  ('pvp-nameczanin-500-opaska','nameczanin',500,'opaska','Opaska Super Nameczanina'),
  ('pvp-majin-1-zbroja','majin',1,'zbroja','Zbroja Młodych Majinów'),
  ('pvp-majin-1-rekawice','majin',1,'rekawice','Rękawice Młodych Majinów'),
  ('pvp-majin-1-pas','majin',1,'pas','Pas Młodych Majinów'),
  ('pvp-majin-1-opaska','majin',1,'opaska','Opaska Młodych Majinów'),
  ('pvp-majin-100-zbroja','majin',100,'zbroja','Zbroja Sług Babidiego'),
  ('pvp-majin-100-rekawice','majin',100,'rekawice','Rękawice Sług Babidiego'),
  ('pvp-majin-100-pas','majin',100,'pas','Pas Sług Babidiego'),
  ('pvp-majin-100-opaska','majin',100,'opaska','Opaska Sług Babidiego'),
  ('pvp-majin-200-zbroja','majin',200,'zbroja','Zbroja Pieczęci Majin'),
  ('pvp-majin-200-rekawice','majin',200,'rekawice','Rękawice Pieczęci Majin'),
  ('pvp-majin-200-pas','majin',200,'pas','Pas Pieczęci Majin'),
  ('pvp-majin-200-opaska','majin',200,'opaska','Opaska Pieczęci Majin'),
  ('pvp-majin-300-zbroja','majin',300,'zbroja','Zbroja Różowego Demona'),
  ('pvp-majin-300-rekawice','majin',300,'rekawice','Rękawice Różowego Demona'),
  ('pvp-majin-300-pas','majin',300,'pas','Pas Różowego Demona'),
  ('pvp-majin-300-opaska','majin',300,'opaska','Opaska Różowego Demona'),
  ('pvp-majin-400-zbroja','majin',400,'zbroja','Zbroja Czystego Chaosu'),
  ('pvp-majin-400-rekawice','majin',400,'rekawice','Rękawice Czystego Chaosu'),
  ('pvp-majin-400-pas','majin',400,'pas','Pas Czystego Chaosu'),
  ('pvp-majin-400-opaska','majin',400,'opaska','Opaska Czystego Chaosu'),
  ('pvp-majin-500-zbroja','majin',500,'zbroja','Zbroja Pradawnego Majina'),
  ('pvp-majin-500-rekawice','majin',500,'rekawice','Rękawice Pradawnego Majina'),
  ('pvp-majin-500-pas','majin',500,'pas','Pas Pradawnego Majina'),
  ('pvp-majin-500-opaska','majin',500,'opaska','Opaska Pradawnego Majina'),
  ('pvp-demon-mrozu-1-zbroja','demon-mrozu',1,'zbroja','Zbroja Młodych Demonów Mrozu'),
  ('pvp-demon-mrozu-1-rekawice','demon-mrozu',1,'rekawice','Rękawice Młodych Demonów Mrozu'),
  ('pvp-demon-mrozu-1-pas','demon-mrozu',1,'pas','Pas Młodych Demonów Mrozu'),
  ('pvp-demon-mrozu-1-opaska','demon-mrozu',1,'opaska','Opaska Młodych Demonów Mrozu'),
  ('pvp-demon-mrozu-100-zbroja','demon-mrozu',100,'zbroja','Zbroja Armii Freezera'),
  ('pvp-demon-mrozu-100-rekawice','demon-mrozu',100,'rekawice','Rękawice Armii Freezera'),
  ('pvp-demon-mrozu-100-pas','demon-mrozu',100,'pas','Pas Armii Freezera'),
  ('pvp-demon-mrozu-100-opaska','demon-mrozu',100,'opaska','Opaska Armii Freezera'),
  ('pvp-demon-mrozu-200-zbroja','demon-mrozu',200,'zbroja','Zbroja Kosmicznej Elity'),
  ('pvp-demon-mrozu-200-rekawice','demon-mrozu',200,'rekawice','Rękawice Kosmicznej Elity'),
  ('pvp-demon-mrozu-200-pas','demon-mrozu',200,'pas','Pas Kosmicznej Elity'),
  ('pvp-demon-mrozu-200-opaska','demon-mrozu',200,'opaska','Opaska Kosmicznej Elity'),
  ('pvp-demon-mrozu-300-zbroja','demon-mrozu',300,'zbroja','Zbroja Lodowego Rodu'),
  ('pvp-demon-mrozu-300-rekawice','demon-mrozu',300,'rekawice','Rękawice Lodowego Rodu'),
  ('pvp-demon-mrozu-300-pas','demon-mrozu',300,'pas','Pas Lodowego Rodu'),
  ('pvp-demon-mrozu-300-opaska','demon-mrozu',300,'opaska','Opaska Lodowego Rodu'),
  ('pvp-demon-mrozu-400-zbroja','demon-mrozu',400,'zbroja','Zbroja Cesarskiego Rodu'),
  ('pvp-demon-mrozu-400-rekawice','demon-mrozu',400,'rekawice','Rękawice Cesarskiego Rodu'),
  ('pvp-demon-mrozu-400-pas','demon-mrozu',400,'pas','Pas Cesarskiego Rodu'),
  ('pvp-demon-mrozu-400-opaska','demon-mrozu',400,'opaska','Opaska Cesarskiego Rodu'),
  ('pvp-demon-mrozu-500-zbroja','demon-mrozu',500,'zbroja','Zbroja Władcy Mrozu'),
  ('pvp-demon-mrozu-500-rekawice','demon-mrozu',500,'rekawice','Rękawice Władcy Mrozu'),
  ('pvp-demon-mrozu-500-pas','demon-mrozu',500,'pas','Pas Władcy Mrozu'),
  ('pvp-demon-mrozu-500-opaska','demon-mrozu',500,'opaska','Opaska Władcy Mrozu')
 ) AS v(slug,race,level,slot,name)
 JOIN content_definitions d ON d.kind='item' AND d.definition_id='pvp-saiyan-'||v.level||'-'||v.slot
 JOIN content_revisions r ON r.id=d.revision_id AND (r.id=new_id OR r.status='draft')
 ON CONFLICT DO NOTHING;
 IF (SELECT count(*) FROM content_definitions WHERE revision_id=new_id AND kind='item'
     AND definition_id ~ '^pvp-(nameczanin|majin|demon-mrozu)-(1|100|200|300|400|500)-(zbroja|rekawice|pas|opaska)$')<>72
  THEN RAISE EXCEPTION 'expected 72 racial pieces'; END IF;

 -- Dopisuje trzy rasowe kopie każdego wpisu ze strojem Saiyan; istniejących nie dubluje.
 CREATE FUNCTION pg_temp.with_races(rows jsonb) RETURNS jsonb LANGUAGE sql AS $f$
  SELECT rows||COALESCE(jsonb_agg(c.copy ORDER BY c.n,c.race),'[]'::jsonb) FROM (
   SELECT e.n,race,jsonb_set(e.row,'{itemId}',to_jsonb(replace(e.row->>'itemId','saiyan',race))) AS copy
   FROM jsonb_array_elements(rows) WITH ORDINALITY AS e(row,n), unnest(ARRAY['nameczanin','majin','demon-mrozu']) AS race
   WHERE e.row->>'itemId' ~ '^pvp-saiyan-(1|100|200|300|400|500)-(zbroja|rekawice|pas|opaska)$') c
  WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(rows) x
   WHERE x->>'itemId'=c.copy->>'itemId' AND x->>'qualityId' IS NOT DISTINCT FROM c.copy->>'qualityId')
 $f$;

 UPDATE content_definitions d SET data=d.data
   ||jsonb_build_object('chests',(SELECT COALESCE(jsonb_agg(c||jsonb_build_object('pool',pg_temp.with_races(c->'pool')) ORDER BY n),'[]'::jsonb)
      FROM jsonb_array_elements(d.data->'chests') WITH ORDINALITY AS t(c,n)))
   ||CASE WHEN d.data ? 'bossChests' THEN jsonb_build_object('bossChests',(SELECT COALESCE(jsonb_agg(c||jsonb_build_object('pool',pg_temp.with_races(c->'pool')) ORDER BY n),'[]'::jsonb)
      FROM jsonb_array_elements(d.data->'bossChests') WITH ORDINALITY AS t(c,n))) ELSE '{}'::jsonb END
 FROM content_revisions r WHERE r.id=d.revision_id AND (r.id=new_id OR r.status='draft')
  AND d.kind='combat_rules' AND d.definition_id='chest_rules';

 UPDATE content_definitions d SET data=jsonb_set(d.data,'{traders}',
   (SELECT COALESCE(jsonb_agg(c||jsonb_build_object('stock',pg_temp.with_races(c->'stock')) ORDER BY n),'[]'::jsonb)
    FROM jsonb_array_elements(d.data->'traders') WITH ORDINALITY AS t(c,n)))
 FROM content_revisions r WHERE r.id=d.revision_id AND (r.id=new_id OR r.status='draft')
  AND d.kind='combat_rules' AND d.definition_id='shops';

 DROP FUNCTION pg_temp.with_races(jsonb);
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
