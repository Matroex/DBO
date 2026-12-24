-- [55] Statystyki mobów i bossów liczą się od wzorcowej postaci z ich poziomu. Bossom zostaje ręczne HP;
-- pozostałe stare statystyki znikają z definicji (to, co kreator zapisze później, działa jako wyjątek).
-- Stare pola world_mob_stats zostają: liczy z nich tryb ręczny Wieży i walki na starszych wersjach.
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 -- Także otwarte szkice, żeby ich publikacja nie przywróciła starych wartości.
 UPDATE content_definitions SET data=data||'{"trainingsPerLevel":1,"mobHits":3,"mobStatPct":50,"bossStatPct":100,"mobMinDamagePct":1,"bossMinDamagePct":3}'::jsonb
  WHERE kind='combat_rules' AND definition_id='world_mob_stats'
  AND (revision_id=new_id OR revision_id IN (SELECT id FROM content_revisions WHERE status='draft' AND id<>new_id));
 UPDATE content_definitions SET data=jsonb_set(data,'{stats}',(data->'stats')-ARRAY['strength','speed','endurance','intelligence','ki','attack','defense','baseAttack','baseDefense'])
  WHERE kind='enemy' AND data->>'mode'='boss' AND jsonb_typeof(data->'stats')='object'
  AND (revision_id=new_id OR revision_id IN (SELECT id FROM content_revisions WHERE status='draft' AND id<>new_id));
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
