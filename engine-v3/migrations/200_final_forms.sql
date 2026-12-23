-- [43b] 8 form finalnych z taska [43]; dodaje tylko brakujące, istniejące identyfikatory zostają jak są.
-- Formy nie mają poziomów techniki: 5 takich samych poziomów (tyle wymaga definicja) i brak ulepszeń.
-- Forma z walutą puli nie ma własnego mnożnika PvM (1). SSB Kaioken i Perfect SSB zastępują SSJ Blue.
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,'technique',t.id,jsonb_strip_nulls(jsonb_build_object(
   'id',t.id,'name',t.name,'description',t.description,'races',jsonb_build_array(t.race),
   'kind','transformation','formId',t.id,'poolCurrency',t.currency,'replaces',t.replaces,
   'cost',0,'baseDamage',0,'cooldownMs',0,'upgrades','[]'::jsonb,
   'levels',jsonb_build_array(l.one,l.one,l.one,l.one,l.one)))
 FROM (VALUES
  -- id, nazwa, rasa, mnożnik PvM, bonus do obrażeń, tury, cooldown, waluta puli, zastępuje, efekty PvP, opis
  ('ssjb-kaioken','SSB Kaioken','saiyan',35,0,3,15,NULL,'ssjb',
   '{"basicSeries":{"chancePct":100,"shots":2,"perTenThousand":0,"limit":2}}',
   'SSJ Blue wzmocniony Kaiokenem. W walce turowej każdy zwykły atak to 2 ciosy, oba mogą być krytyczne.'),
  ('ssjb-perfect','Perfect SSB','saiyan',35,0,3,15,NULL,'ssjb',
   '{"blockNonDivine":{}}',
   'Doskonałe opanowanie SSJ Blue. W walce turowej przez chwilę blokuje wszystkie nieboskie ataki.'),
  ('ultra-instinct','Ultra Instynkt','saiyan',1,0,10,21,'boskie',NULL,
   '{"dodge":{"chancePct":90},"damageBoost":{"attackPct":10,"techniquePct":10}}',
   'Ciało porusza się samo. W walce turowej daje 90% szansy na unik i wzmacnia ataki.'),
  ('ultra-ego','Ultra Ego','saiyan',1,0,10,21,'zniszczenia',NULL,
   '{"ramp":{"pct":3},"endRelease":{"pct":100}}',
   'Moc zniszczenia rośnie z walką. W walce turowej obrażenia rosną z każdą turą, a zebrane ciosy wracają do przeciwnika na koniec formy.'),
  ('beast','Beast','ziemianin',1,100,10,21,'ukryty-potencjal',NULL,
   '{"damageBoost":{"attackPct":10,"techniquePct":10}}',
   'Bestia uśpiona w Ziemianinie. W walce turowej ogromnie zwiększa obrażenia.'),
  ('frost5','Black Form','demon-mrozu',1,80,10,21,'diabelskie',NULL,
   '{"pierce":{"pct":30},"drainKi":{"pct":10}}',
   'Czarna forma Demona Mrozu. W walce turowej przebija obronę i kradnie KI.'),
  ('namek-pakt-smoka','Pakt Smoka','nameczanin',1,60,10,21,'smocze',NULL,
   '{"regenHp":{"pct":10},"lifesteal":{"pct":25}}',
   'Pakt ze Smokiem. W walce turowej regeneruje HP i kradnie życie.'),
  ('buu-ssj','Postać Super Saiyana','majin',1,80,10,21,'buu',NULL,
   '{"revive":{"pct":40}}',
   'Majin po wchłonięciu Super Saiyana. W walce turowej raz przywraca do życia.')
 ) AS t(id,name,race,mult,damage,rounds,cd,currency,replaces,fx,description)
 CROSS JOIN LATERAL (SELECT jsonb_build_object('costKi',0,'costHpPct',0,'statMultiplier',t.mult,'damagePct',t.damage,'durationMinutes',60,
   'durationRounds',t.rounds,'cooldownRounds',t.cd,'backlashMultiplier',1,'effects',t.fx::jsonb) AS one) AS l
 ON CONFLICT DO NOTHING;

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
