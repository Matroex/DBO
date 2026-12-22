-- Zwykli World Bossy: stan bossa trzyma serwer, zasady i esencje są treścią kreatora.
CREATE TABLE world_boss_state (
 boss_id text PRIMARY KEY,
 map_id text,
 path jsonb,
 since bigint NOT NULL DEFAULT 0,
 available_at bigint NOT NULL DEFAULT 0,
 battle_id uuid REFERENCES active_world_battles(id) ON DELETE SET NULL
);
CREATE TABLE world_boss_cooldowns (
 boss_id text NOT NULL,
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 until bigint NOT NULL,
 PRIMARY KEY (boss_id,character_id)
);

DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,'item',slug,jsonb_build_object('name',name,'image','assets/items/'||slug||'.png','slot','esencja','category','pvp','stackable',false,
  'qualityIds',jsonb_build_array('common','uncommon','rare','epic','legendary','mythic'),'defaultQualityId','common','sellable',false,'sell',0,'base',base::jsonb)
 FROM (VALUES
  ('esencja-boss-szatan','Esencja Szatana Serduszko','{"maxHpPct":25,"maxKiPct":25}'),
  ('esencja-boss-vegeta','Esencja Księcia Vegety','{"critChance":10,"techniqueCritChance":10}'),
  ('esencja-boss-freezer','Esencja Freezera','{"critDamage":10,"techniqueCritDamage":10}'),
  ('esencja-boss-komorczak','Esencja Komórczaka','{"defensePct":20,"damageReductionPct":10}'),
  ('esencja-boss-buu','Esencja Buu','{"attackValuePct":25,"techniqueValuePct":25}')
 ) AS v(slug,name,base);

 -- Listę łupu i map właściciel uzupełnia w kreatorze; pusta lista map = wszystkie dostępne.
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,'combat_rules','world_bosses',jsonb_build_object('roamMinutes',5,'lossCooldownSeconds',60,'strengthPct',50,'lootRolls',10,
  'essenceChances','{"uncommon":75,"rare":50,"epic":10,"legendary":1,"mythic":0.01}'::jsonb,
  'bosses',(SELECT jsonb_agg(jsonb_build_object('id',id,'name',name,'image','assets/ui/moby/'||portrait||'.webp','essence','esencja-boss-'||essence,'level',1,'respawnMinutes',360,'maps','[]'::jsonb,'loot','[]'::jsonb) ORDER BY n)
   FROM (VALUES
    (1,'szatan-serduszko','Szatan Serduszko','szatan-serduszko','szatan'),
    (2,'vegeta','Książę Saiyan Vegeta','ksiaze-saiyan-vegeta','vegeta'),
    (3,'freezer','Freezer','freezer','freezer'),
    (4,'komorczak','Komórczak','komorczak','komorczak'),
    (5,'buu','Buu','buu','buu')
   ) AS b(n,id,name,portrait,essence)));

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
