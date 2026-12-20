CREATE TABLE character_streaks (
 character_id uuid PRIMARY KEY REFERENCES characters ON DELETE CASCADE,
 checked_day date NOT NULL, completed_day date, days integer NOT NULL DEFAULT 0 CHECK(days>=0),
 shields integer NOT NULL DEFAULT 0 CHECK(shields BETWEEN 0 AND 2)
);
-- Preserve consecutive, fully claimed days through today or yesterday.
WITH completed AS (
 SELECT character_id,activity_day,
  activity_day+(row_number() OVER(PARTITION BY character_id ORDER BY activity_day DESC))::int AS run
 FROM character_daily_activities WHERE claimed_mask=7 AND activity_day<=(now() AT TIME ZONE 'Europe/Warsaw')::date
)
INSERT INTO character_streaks(character_id,checked_day,completed_day,days)
 SELECT character_id,max(activity_day),max(activity_day),count(*)::int
 FROM completed GROUP BY character_id,run
 HAVING max(activity_day)>=(now() AT TIME ZONE 'Europe/Warsaw')::date-1;

CREATE TABLE character_shop_effects (
 character_id uuid NOT NULL REFERENCES characters ON DELETE CASCADE,
 item_id text NOT NULL, starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL,
 PRIMARY KEY(character_id,item_id,starts_at), CHECK(ends_at>starts_at)
);
CREATE INDEX shop_effect_end ON character_shop_effects(character_id,ends_at);
CREATE INDEX dragon_limits ON character_item_operation_receipts(character_id,target,created_at) WHERE action='shop_buy';

DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,'item',k,jsonb_build_object(
 'name',label,'image','assets/items/'||k||'.png','slot',CASE WHEN k='kolekcjoner-gwiazd' THEN 'tytul' ELSE 'uzytkowy' END,
 'stackable',k<>'kolekcjoner-gwiazd','requiredLevel',1,'qualityIds',jsonb_build_array('common'),'defaultQualityId','common',
 'sell',0,'sellable',false,'tradeable',false,'base','{}'::jsonb)
 || CASE WHEN k='kolekcjoner-gwiazd' THEN '{"titleColor":"#1746A2","base":{"moveSpeedPct":50}}'::jsonb ELSE '{}'::jsonb END
 FROM (VALUES ('sakiewka-pylu','Sakiewka Pyłu'),('zapas-kowala','Zapas Kowala'),
 ('szkatulka-wojownika','Szkatułka Wojownika'),('warsztat-bulmy','Warsztat Bulmy'),
 ('podreczny-smoczy-radar','Podręczny Smoczy Radar 24h'),('wzmocniony-radar','Wzmocniony Radar'),
 ('esencja-zenkai','Esencja Zenkai'),('sakiewka-mr-satana','Sakiewka Mr. Satana'),
 ('kadzidlo-mistrza-roshi','Kadzidło Mistrza Roshi'),('legendarna-szkatulka','Legendarna Szkatułka'),
 ('tarcza-serii','Tarcza serii'),('kolekcjoner-gwiazd','Kolekcjoner Gwiazd')) items(k,label);
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
