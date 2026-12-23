-- [43a] Pula bonusów form finalnych: postęp postaci (osobno dla formy i bonusu), chwila włączenia przemiany
-- (trening liczy bonus ze startu, także drugiego z kolejki) i edytowalne zasady puli w treści gry.
CREATE TABLE character_form_bonuses (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 technique_id text NOT NULL,
 bonus_id text NOT NULL,
 level integer NOT NULL CHECK(level BETWEEN 1 AND 100),
 PRIMARY KEY(character_id,technique_id,bonus_id)
);
ALTER TABLE character_transformation_state ADD COLUMN activated_at timestamptz NOT NULL DEFAULT now();
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 VALUES(new_id,'combat_rules','form_pool',jsonb_build_object(
  'name','Bonusy formy',
  'prices','[{"toLevel":10,"cost":10},{"toLevel":20,"cost":20},{"toLevel":30,"cost":30}]'::jsonb,
  'bonuses',(SELECT jsonb_agg(jsonb_build_object('id',id,'name',name,'step',step,'maxLevel',30) ORDER BY ord) FROM (VALUES
   (1,'stats','Wszystkie statystyki',2::numeric),
   (2,'zenkaiBoostPct','Siła Zenkai Boost',1),
   (3,'zenkaiPowerPct','Zenkai Power',1),
   (4,'zenkaiBoostChancePct','Szansa na Zenkai Boost',1),
   (5,'zenkaiPowerChancePct','Szansa na Zenkai Power',1),
   (6,'mobDropPct','Drop z mobów',1),
   (7,'critDamagePct','Obrażenia krytyczne',1),
   (8,'techCritDamagePct','Krytyki technik',1),
   (9,'mobLevel','Poziom mobów',1),
   (10,'expPct','Doświadczenie',10),
   (11,'goldPct','Złoto',10),
   (12,'divineKiPct','Zdobywanie Boskiej KI',1),
   (13,'trainingBasePct','Baza treningu',1),
   (14,'mergeChancePct','Szansa połączenia przedmiotów',0.1),
   (15,'trainingResultPct','Rezultat treningu',1),
   (16,'particleDropPct','Szansa dropu cząsteczek',3.3333)
  ) AS b(ord,id,name,step))))
 ON CONFLICT DO NOTHING;

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
