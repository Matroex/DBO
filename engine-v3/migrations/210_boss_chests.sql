-- [53a] 31 skrzyń bossów: przedmioty i przypięcie do istniejących bossów o tej samej nazwie. Pule i resztę bossów ustawia właściciel w kreatorze.
DO $$
DECLARE old_id uuid; new_id uuid; chests jsonb;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 CREATE TEMP TABLE boss_chest(n int, slug text, name text) ON COMMIT DROP;
 INSERT INTO boss_chest VALUES
  (1,'piccolo','Piccolo'),
  (2,'wszechmogacy','Wszechmogący'),
  (3,'szatan-serduszko','Szatan Serduszko'),
  (4,'goku','Goku'),
  (5,'vegeta','Vegeta'),
  (6,'beerus','Beerus'),
  (7,'freezer','Freezer'),
  (8,'komorczak','Komorczak'),
  (9,'c17','C17'),
  (10,'c16','C16'),
  (11,'c18','C18'),
  (12,'c19','C19'),
  (13,'c20','C20'),
  (14,'fat-buu','Fat Buu'),
  (15,'kid-buu','Kid Buu'),
  (16,'ginyu-force','Ginyu Force'),
  (17,'kaioh','Kaioh'),
  (18,'krol-zaswiatow','Król Zaświatów'),
  (19,'majin-vegeta','Majin Vegeta'),
  (20,'dabura','Dabura'),
  (21,'super-c17','Super C17'),
  (22,'goku-black','Goku Black'),
  (23,'golden-frieza','Golden Frieza'),
  (24,'whis','Whis'),
  (25,'toppo','Toppo'),
  (26,'jiren','Jiren'),
  (27,'wszechswiat-6','Wszechświat 6'),
  (28,'smok-zyczen','Smok Życzeń'),
  (29,'shenron','Shenron'),
  (30,'omega-shenron','Omega Shenron'),
  (31,'bebi','Bebi');

 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,'item','skrzynia-boss-'||slug,jsonb_build_object('name','Skrzynia: '||name,'slot','uzytkowy','image','assets/items/skrzynia-boss-'||slug||'.png',
  'base','{}'::jsonb,'stackable',true,'sellable',false,'sell',0,'qualityIds',jsonb_build_array('common'),'defaultQualityId','common','requiredLevel',1,
  'description','Wypada z bossa: '||name||'. Kliknij prawym przyciskiem i otwórz; zawartość jest losowa.')
 FROM boss_chest;

 -- Bossowie z mapy, World Bossy i bossy grupowe. Nazwy porównujemy bez polskich znaków, wielkości liter i dopisku „(Boss)”.
 WITH bosses AS (
  SELECT definition_id AS id,data->>'name' AS name FROM content_definitions WHERE revision_id=new_id AND kind='enemy' AND data->>'mode'='boss'
  UNION SELECT b->>'id',b->>'name' FROM content_definitions d, jsonb_array_elements(d.data->'bosses') b
   WHERE d.revision_id=new_id AND d.kind='combat_rules' AND d.definition_id IN ('world_bosses','group_bosses')
 ), named AS (
  SELECT id,translate(lower(regexp_replace(trim(name),'\s*\(boss\)$','','i')),'ąćęłńóśźżĄĆĘŁŃÓŚŹŻ','acelnoszzacelnoszz') AS name FROM bosses
 )
 SELECT jsonb_agg(jsonb_build_object('chestId','skrzynia-boss-'||c.slug,'chancePct',100,'pool','[]'::jsonb,
   'bosses',(SELECT COALESCE(jsonb_agg(DISTINCT x.id),'[]'::jsonb) FROM named x
    WHERE x.id=c.slug OR x.name=translate(lower(c.name),'ąćęłńóśźżĄĆĘŁŃÓŚŹŻ','acelnoszzacelnoszz'))) ORDER BY c.n)
 INTO chests FROM boss_chest c;

 UPDATE content_definitions SET data=data||jsonb_build_object('bossChests',chests)
 WHERE revision_id=new_id AND kind='combat_rules' AND definition_id='chest_rules';
 IF NOT FOUND THEN RAISE EXCEPTION 'chest_rules missing'; END IF;

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
