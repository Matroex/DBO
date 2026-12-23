-- [41b] 29 technik bojowych dla 5 ras (wartości z taska [41]); istniejące identyfikatory zostają jak są.
-- Na poziomach 1–5: obrażenia = dmg × 1/2/5/10/15, koszt KI = ki × 1/3/5/10/50.
-- Odnowienie: cd tur w walkach turowych, cd × 2 s na mapie. Tablica w efekcie = wartość na poziom.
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
   'cost',t.ki,'baseDamage',t.dmg,'cooldownMs',t.cd*2000,'cooldownRounds',t.cd,
   'upgrades','[
    {"to":2,"level":250,"kiStat":200,"gold":5000,"particles":{"zenkai":500,"kaio":500}},
    {"to":3,"level":500,"kiStat":1000,"gold":50000,"particles":{"zenkai":1500,"kaio":1500}},
    {"to":4,"level":800,"kiStat":5000,"gold":500000,"particles":{"zenkai":5000,"kaio":5000}},
    {"to":5,"level":1000,"kiStat":10000,"gold":5000000,"particles":{"zenkai":10000,"kaio":10000}}]'::jsonb,
   'levels',(SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'costKi',t.ki*(ARRAY[1,3,5,10,50])[n],
      'baseDamage',t.dmg*(ARRAY[1,2,5,10,15])[n],
      'cooldownMs',t.cd*2000,'cooldownRounds',t.cd,'durationRounds',t.rounds,
      'shots',t.shots[n],
      'effects',(SELECT jsonb_object_agg(e.key,(SELECT COALESCE(jsonb_object_agg(f.key,
          CASE WHEN jsonb_typeof(f.value)='array' THEN f.value->(n-1) ELSE f.value END),'{}'::jsonb) FROM jsonb_each(e.value) f))
        FROM jsonb_each(t.fx::jsonb) e))) ORDER BY n)
    FROM generate_series(1,5) n))
 FROM (VALUES
  -- id, nazwa, rasa, obrażenia, KI, cd, czas, ciosy, efekty, opis
  ('genki_dama','Genki Dama','saiyan',150,100,12,1,NULL::int[],'{"gather":{"bonusPct":[40,50,60,70,80],"cooldownRounds":4}}',
   'Zbieraj energię (osobny ruch, bez ataku), a potem ciśnij w przeciwnika kulę życiowej energii. Każde zebranie zwiększa obrażenia następnego rzutu.'),
  ('galick_gun','Galick Gun','saiyan',110,100,8,1,NULL,'{"crit":{"chancePct":[10,15,20,25,30],"multiplier":1}}',
   'Fioletowa fala KI ze zwiększoną szansą na trafienie krytyczne.'),
  ('big_bang','Big Bang Attack','saiyan',130,150,10,1,NULL,'{"stun":{"chancePct":[10,14,18,21,25]}}',
   'Potężna kula energii, która może ogłuszyć przeciwnika na 1 turę.'),
  ('final_flash','Final Flash','saiyan',180,250,15,1,NULL,'{"charge":{"turns":1},"pierce":{"pct":[20,28,35,43,50]}}',
   'Po 1 turze ładowania wystrzeliwuje oślepiający promień, który przebija część obrony przeciwnika.'),
  ('stardust_breaker','Stardust Breaker','saiyan',100,120,9,1,ARRAY[2,3,3,4,4],'{"seriesBonus":{"pct":10}}',
   'Seria energetycznych ciosów. Obrażenia dzielą się na ciosy, a każdy cios dostaje dodatkowo 10% całej siły ataku.'),
  ('hakai','Hakai','saiyan',160,300,18,1,NULL,'{"execute":{"belowHpPct":25,"bonusPct":[50,75,100,125,150]}}',
   'Energia zniszczenia. Zadaje dużo większe obrażenia, gdy przeciwnik ma mniej niż 25% HP.'),
  ('tnacy_dysk','Tnący Dysk','ziemianin',100,80,7,3,NULL,'{"bleed":{"damagePct":[5,8,10,13,15]}}',
   'Wirujący dysk KI, który rani przeciwnika: przez 3 tury krwawi i traci HP zależnie od siły trafienia.'),
  ('kiko','KiKo','ziemianin',200,100,12,1,NULL,'{"hpCost":{"pct":10},"pierce":{"pct":30}}',
   'Desperacka fala z dłoni złożonych w trójkąt. Przebija 30% obrony, ale oprócz KI kosztuje 10% aktualnego HP.'),
  ('solar_kamehameha','Solar Kamehameha','ziemianin',140,150,10,1,NULL,'{"stun":{"chancePct":[15,20,25,30,35]}}',
   'Kamehameha skupiona w słonecznym blasku. Może ogłuszyć przeciwnika na 1 turę.'),
  ('rozproszone_ki','Rozproszone KI','ziemianin',90,90,6,1,ARRAY[3,4,5,6,7],'{}',
   'Grad małych pocisków KI. Obrażenia dzielą się na ciosy, a każdy trafia i krytykuje osobno.'),
  ('wilczy_kiel','Pięść Wilczego Kła','ziemianin',110,60,6,2,ARRAY[3,3,3,3,3],'{"dodge":{"chancePct":[5,9,13,16,20]}}',
   'Seria 3 błyskawicznych ciosów w wilczym stylu, po której przez 2 tury łatwiej unikasz ataków.'),
  ('sterowana_kula','Sterowana Kula','ziemianin',120,110,9,1,NULL,'{"unavoidable":{},"boost":{"pct":[0,10,20,30,40]}}',
   'Kula KI prowadzona myślą. Nie da się jej uniknąć, a od 2. poziomu zadaje też więcej obrażeń (do +40%).'),
  ('sbc','Special Beam Cannon','nameczanin',250,200,14,1,NULL,'{"charge":{"turns":3},"pierce":{"pct":[40,48,55,63,70]}}',
   'Wirujący promień ładowany przez 3 tury. Przebija dużą część obrony przeciwnika.'),
  ('granat_swiatla','Granat Światła','nameczanin',120,120,9,1,NULL,'{"stun":{"chancePct":20},"regenKi":{"pct":[5,8,10,13,15]}}',
   'Rozbłysk energii, który może ogłuszyć przeciwnika, a na początku twojej następnej tury oddaje ci część maks. KI.'),
  ('masenko','Masenko','nameczanin',110,90,7,1,NULL,'{"lifesteal":{"pct":[10,15,20,25,30]}}',
   'Fala KI wystrzelona znad głowy. Leczy cię o część zadanych obrażeń.'),
  ('regeneracja','Regeneracja Nameczańska','nameczanin',0,200,12,3,NULL,'{"regenHp":{"pct":[4,6,7,9,10]}}',
   'Nie atakuje. Przez 3 tury odnawia co turę część maks. HP.'),
  ('wyssanie_zycia','Wyssanie Życia','nameczanin',90,150,10,1,NULL,'{"lifesteal":{"pct":[50,63,75,88,100]}}',
   'Wysysa siły życiowe przeciwnika i leczy cię o dużą część zadanych obrażeń.'),
  ('uscisk','Rozciągliwy Uścisk','nameczanin',80,80,8,1,NULL,'{"stun":{"chancePct":[25,30,35,40,45]},"lifesteal":{"pct":15}}',
   'Wydłużone ramię chwyta przeciwnika: może go ogłuszyć na 1 turę i leczy cię o 15% zadanych obrażeń.'),
  ('death_ball','Death Ball','demon-mrozu',180,250,15,3,NULL,'{"charge":{"turns":1},"bleed":{"damagePct":10}}',
   'Po 1 turze ładowania zrzuca na przeciwnika kulę śmierci, po której przez 3 tury krwawi.'),
  ('super_nova','Super Nova','demon-mrozu',200,300,18,1,NULL,'{"pierce":{"pct":[20,25,30,35,40]}}',
   'Ognista kula o sile gwiazdy, przebijająca część obrony przeciwnika.'),
  ('planet_burst','Planet Burst','demon-mrozu',220,400,21,1,NULL,'{"charge":{"turns":2},"execute":{"belowHpPct":40,"bonusPct":[25,38,50,63,75]}}',
   'Atak niszczący planety, ładowany przez 2 tury. Zadaje większe obrażenia, gdy przeciwnik ma mniej niż 40% HP.'),
  ('uderzenie_novy','Uderzenie Novy','demon-mrozu',120,120,9,1,NULL,'{"crit":{"chancePct":[10,14,18,21,25],"multiplier":2}}',
   'Skoncentrowany wybuch z dodatkową szansą na trafienie krytyczne z co najmniej podwójnymi obrażeniami.'),
  ('telekineza','Telekinetyczny Uścisk','demon-mrozu',70,150,10,1,NULL,'{"stun":{"chancePct":[30,36,43,49,55]}}',
   'Miażdży przeciwnika siłą woli. Słaby cios, ale duża szansa na ogłuszenie na 1 turę.'),
  ('cukierkowy_laser','Cukierkowy Laser Przemiany','majin',50,300,18,2,NULL,'{"stun":{"chancePct":[20,25,30,35,40]}}',
   'Różowy promień, który może zamienić przeciwnika w cukierka: traci wtedy 2 tury.'),
  ('atak_zaglady','Atak Zagłady Ludzkości','majin',100,200,14,1,ARRAY[4,5,6,7,8],'{}',
   'Deszcz różowych promieni. Obrażenia dzielą się na ciosy, a każdy trafia i krytykuje osobno.'),
  ('wchloniecie','Wchłonięcie','majin',0,300,21,1,NULL,'{"absorb":{"pct":[5,8,10,13,15],"rounds":5}}',
   'Nie zadaje obrażeń. Na 5 tur zabiera przeciwnikowi część siły, szybkości, wytrzymałości, inteligencji i KI i dodaje je tobie. Nie działa na World Bossy.'),
  ('pochlanianie_ki','Pochłanianie KI','majin',60,50,7,1,NULL,'{"drainKi":{"pct":[10,14,18,21,25]}}',
   'Zabiera przeciwnikowi część KI i oddaje ją tobie.'),
  ('vaporize','Vaporize','majin',140,150,10,1,NULL,'{"lifesteal":{"pct":[10,14,18,21,25]}}',
   'Zmienia energię przeciwnika w parę i leczy cię o część zadanych obrażeń.'),
  ('eksplozja_ki','Eksplozja KI','majin',190,200,14,2,NULL,'{"hpCost":{"pct":10},"shield":{"pct":[10,15,20,25,30]}}',
   'Wybuch własnej energii: kosztuje 10% aktualnego HP, a tarcza przez 2 tury pochłania obrażenia.')
 ) AS t(id,name,race,dmg,ki,cd,rounds,shots,fx,description)
 ON CONFLICT DO NOTHING;

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
