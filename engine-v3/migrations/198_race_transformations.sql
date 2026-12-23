-- [42c] 18 przemian dla 5 ras (wartości z taska [42]); istniejące identyfikatory (także Kaioken) zostają jak są.
-- PvM: 60 min, mnożnik statystyk, za darmo. PvP: ruch w układzie walki, koszt KI 0, mnożnik zwrotny x1.
-- Tablica = wartość na poziom 1-5. Wymagania (na poziom 2-5) są wspólne dla grup z tabeli w [42].
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,'technique',t.id,jsonb_build_object(
   'id',t.id,'name',t.name,'description',t.description,'races',jsonb_build_array(t.race),
   'kind','transformation','formId',t.id,'cost',0,'baseDamage',0,'cooldownMs',0,
   'levels',(SELECT jsonb_agg(jsonb_build_object(
      'costKi',0,'costHpPct',0,'statMultiplier',t.mult[n],'damagePct',t.damage[n],'durationMinutes',60,
      'durationRounds',t.rounds[n],'cooldownRounds',t.cd,'backlashMultiplier',1,
      'effects',(SELECT COALESCE(jsonb_object_agg(e.key,(SELECT COALESCE(jsonb_object_agg(f.key,
          CASE WHEN jsonb_typeof(f.value)='array' THEN f.value->(n-1) ELSE f.value END),'{}'::jsonb) FROM jsonb_each(e.value) f)),'{}'::jsonb)
        FROM jsonb_each(t.fx::jsonb) e)) ORDER BY n)
    FROM generate_series(1,5) n),
   'upgrades',(SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'to',n+1,'level',u.level[n],'kiStat',u.ki[n],'divineKi',u.divine[n],'gold',u.gold[n],
      'particles',jsonb_strip_nulls(jsonb_build_object('zenkai',(ARRAY[1000,1500,2000,2500])[n],t.currency,u.amount[n],'boskie',u.god[n])))) ORDER BY n)
    FROM generate_series(1,4) n))
 FROM (VALUES
  -- id, nazwa, rasa, mnożnik PvM, bonus do obrażeń, tury, cooldown, grupa wymagań, druga waluta, efekty PvP, opis
  ('ssj','Super Saiyan','saiyan',ARRAY[5,6,6,7,8],ARRAY[0,0,0,0,0],ARRAY[5,5,5,4,3],12,'s1','komorki-ssj',
   '{"statStrongest":{"pct":[10,20,40,60,80]}}',
   'Przemiana w Super Saiyanina. W walce turowej wzmacnia najsilniejszą statystykę.'),
  ('ssj2','Super Saiyan 2','saiyan',ARRAY[10,10,11,12,12],ARRAY[0,0,0,0,0],ARRAY[5,5,5,4,3],12,'s2','komorki-ssj',
   '{"statsSelected":{"strengthPct":[10,15,20,25,30],"speedPct":0,"endurancePct":[10,15,20,25,30],"intelligencePct":0,"kiPct":0}}',
   'Drugi poziom Super Saiyanina. W walce turowej zwiększa atak i wytrzymałość.'),
  ('ssj3','Super Saiyan 3','saiyan',ARRAY[15,15,16,16,17],ARRAY[100,110,120,140,200],ARRAY[21,21,21,21,21],21,'s3','komorki-ssj',
   '{"kiUpkeep":{"pct":[10,12,15,20,20]},"vulnerable":{"pct":25},"statsAll":{"pct":50}}',
   'Ogromna moc i ogromny koszt: w walce turowej trwa, dopóki starcza KI, mocno zwiększa obrażenia i statystyki, ale przyjmujesz o 25% więcej obrażeń.'),
  ('ssj4','Super Saiyan 4','saiyan',ARRAY[20,20,21,22,22],ARRAY[0,0,0,0,0],ARRAY[3,3,3,3,3],21,'s4','komorki-ssj',
   '{"basicSeries":{"chancePct":[20,25,30,35,35],"shots":[2,2,3,3,4],"perTenThousand":1,"limit":10}}',
   'Pierwotna moc Saiyan. W walce turowej zwykły atak może zmienić się w serię pełnych ciosów; im większa przewaga siły nad wytrzymałością wroga, tym dłuższa.'),
  ('ssj-god','SSJ God','saiyan',ARRAY[30,30,30,30,30],ARRAY[0,0,0,0,0],ARRAY[21,21,21,21,21],21,'god','komorki-ssj',
   '{"lockForms":{}}',
   'Boska przemiana. Po jej użyciu w walce turowej żadna inna przemiana nie zadziała do końca walki.'),
  ('ssjb','SSJ Blue','saiyan',ARRAY[30,30,30,30,30],ARRAY[0,0,0,0,0],ARRAY[1,1,1,2,2],21,'blue','komorki-ssj',
   '{"statsAll":{"pct":[100,200,300,400,500]}}',
   'Boska moc w błękitnej formie. W walce turowej przez chwilę ogromnie zwiększa wszystkie statystyki.'),
  ('potential','Wydobyty Potencjał','ziemianin',ARRAY[5,8,10,12,13],ARRAY[0,0,0,0,0],ARRAY[5,5,5,5,5],12,'potential','ukryty-potencjal',
   '{"statTop3":{"pct":[20,40,60,80,100]}}',
   'Uwalnia ukryty potencjał. W walce turowej wzmacnia 3 najwyższe statystyki.'),
  ('mystic','Forma Mystic','ziemianin',ARRAY[15,19,23,27,30],ARRAY[0,0,0,0,0],ARRAY[21,21,21,21,21],21,'mystic','ukryty-potencjal',
   '{"damageBoost":{"attackPct":[20,40,60,80,100],"techniquePct":[20,40,60,80,100]}}',
   'Spokojna, w pełni rozbudzona moc. W walce turowej wzmacnia ataki i techniki.'),
  ('frost1','Forma Demona 1','demon-mrozu',ARRAY[5,6,6,7,8],ARRAY[0,0,0,0,0],ARRAY[5,5,5,5,5],12,'s1','mrozne',
   '{"guard":{"pct":[10,13,16,19,22]}}',
   'Pierwsza forma Demona Mrozu. W walce turowej zmniejsza otrzymywane obrażenia.'),
  ('frost2','Forma Demona 2','demon-mrozu',ARRAY[10,10,11,12,12],ARRAY[0,0,0,0,0],ARRAY[5,5,5,5,5],12,'s2','mrozne',
   '{"damageBoost":{"attackPct":0,"techniquePct":[15,20,25,30,35]}}',
   'Druga forma Demona Mrozu. W walce turowej wzmacnia techniki.'),
  ('frost3','Forma Demona 3','demon-mrozu',ARRAY[15,15,16,17,18],ARRAY[0,0,0,0,0],ARRAY[4,4,4,4,4],12,'s3','mrozne',
   '{"pierce":{"pct":[15,20,25,30,35]}}',
   'Trzecia forma Demona Mrozu. W walce turowej ataki przebijają część obrony przeciwnika.'),
  ('frost4','Golden Form','demon-mrozu',ARRAY[20,22,25,27,30],ARRAY[50,70,90,110,130],ARRAY[4,4,4,4,4],21,'s4','mrozne',
   '{"kiUpkeep":{"pct":8}}',
   'Złota forma. W walce turowej mocno zwiększa obrażenia, ale co turę zużywa 8% maks. KI.'),
  ('namek-giant','Powiększenie','nameczanin',ARRAY[5,6,6,7,8],ARRAY[0,0,0,0,0],ARRAY[5,5,5,5,5],12,'s1','natura',
   '{"maxHp":{"pct":[20,30,40,50,60]}}',
   'Nameczanin rośnie do ogromnych rozmiarów. W walce turowej zwiększa maks. HP.'),
  ('namek-pakt-rasy','Pakt Rasy','nameczanin',ARRAY[10,10,11,12,12],ARRAY[0,0,0,0,0],ARRAY[5,5,5,5,5],12,'s2','natura',
   '{"regenHp":{"pct":[3,4,5,6,7]}}',
   'Połączenie sił z pobratymcem. W walce turowej co turę odnawia HP.'),
  ('namek-pakt-krwi','Pakt Krwi','nameczanin',ARRAY[15,15,16,17,18],ARRAY[0,0,0,0,0],ARRAY[4,4,4,4,4],12,'s3','natura',
   '{"lifesteal":{"pct":[15,20,25,30,35]}}',
   'Więź krwi. W walce turowej leczysz się częścią zadanych obrażeń.'),
  ('namek-pakt-wyniesienia','Pakt Wyniesienia','nameczanin',ARRAY[20,22,25,27,30],ARRAY[40,50,60,70,80],ARRAY[4,4,4,4,4],21,'s4','natura',
   '{"regenHp":{"pct":5},"regenKi":{"pct":5}}',
   'Najwyższy pakt Nameczan. W walce turowej zwiększa obrażenia i co turę odnawia HP oraz KI.'),
  ('buu-kai','Postać Boga Światów','majin',ARRAY[5,6,6,7,8],ARRAY[0,0,0,0,0],ARRAY[5,5,5,5,5],12,'s1','buu',
   '{"regenKi":{"pct":[4,5,6,7,8]}}',
   'Majin przybiera postać po wchłonięciu Boga Światów. W walce turowej co turę odnawia KI.'),
  ('buu-fuzja','Postać Fuzyjna','majin',ARRAY[10,10,11,12,12],ARRAY[0,0,0,0,0],ARRAY[5,5,5,5,5],12,'s2','buu',
   '{"extraAttack":{"chancePct":[15,20,25,30,35]}}',
   'Postać z wchłoniętej fuzji. W walce turowej daje szansę na dodatkowy zwykły atak.'),
  ('buu-mystic','Postać Mystic','majin',ARRAY[15,15,16,17,18],ARRAY[0,0,0,0,0],ARRAY[4,4,4,4,4],12,'s3','buu',
   '{"damageBoost":{"attackPct":0,"techniquePct":[25,35,45,55,65]}}',
   'Postać po wchłonięciu mistycznej mocy. W walce turowej mocno wzmacnia techniki.'),
  ('buu-pierwotna','Postać Pierwotna','majin',ARRAY[20,22,25,27,30],ARRAY[50,50,50,50,50],ARRAY[4,4,4,4,4],21,'s4','buu',
   '{"revive":{"pct":[10,15,20,25,30]}}',
   'Czysta, pierwotna postać. W walce turowej zwiększa obrażenia, a raz na walkę przywraca do życia, jeśli forma jest wtedy aktywna.')
 ) AS t(id,name,race,mult,damage,rounds,cd,tier,currency,fx,description)
 JOIN (VALUES
  -- grupa, poziom postaci, statystyka KI, Boska KI, złoto, druga waluta, Boskie cząsteczki
  ('s1',ARRAY[200,200,200,200],ARRAY[50000,100000,200000,300000],NULL::int[],ARRAY[100000,200000,300000,500000],ARRAY[1000,1500,2000,2500],NULL::int[]),
  ('s2',ARRAY[300,300,300,300],ARRAY[200000,200000,200000,200000],NULL,ARRAY[1000000,2000000,3000000,4000000],ARRAY[1000,1500,2000,2500],NULL),
  ('s3',ARRAY[400,400,400,400],ARRAY[500000,1000000,2000000,5000000],NULL,ARRAY[10000000,20000000,30000000,40000000],ARRAY[10000,15000,20000,25000],NULL),
  ('s4',ARRAY[500,600,700,800],ARRAY[1000000,2000000,5000000,10000000],NULL,ARRAY[10000000,20000000,30000000,40000000],ARRAY[10000,15000,20000,25000],NULL),
  ('god',ARRAY[500,600,700,800],ARRAY[0,0,0,0],ARRAY[1000,2000,4000,5000],ARRAY[10000000,20000000,30000000,40000000],ARRAY[10000,15000,20000,25000],ARRAY[100,200,500,1000]),
  ('blue',ARRAY[500,600,700,800],ARRAY[0,0,0,0],ARRAY[5000,10000,15000,20000],ARRAY[10000000,20000000,30000000,40000000],ARRAY[10000,15000,20000,25000],ARRAY[100,200,500,1000]),
  ('potential',ARRAY[200,240,280,300],ARRAY[200000,200000,200000,200000],NULL,ARRAY[1000000,2000000,3000000,4000000],ARRAY[1000,1500,2000,2500],NULL),
  ('mystic',ARRAY[500,600,700,800],ARRAY[1000000,2000000,5000000,10000000],NULL,ARRAY[10000000,20000000,30000000,40000000],ARRAY[10000,15000,20000,25000],NULL)
 ) AS u(tier,level,ki,divine,gold,amount,god) USING (tier)
 ON CONFLICT DO NOTHING;

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
