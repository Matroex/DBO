-- [54] Limit poziomu 1 000 000: szersze kolumny EXP, łagodniejsza krzywa powyżej 200 i mniej EXP z mobów od 200.
ALTER TABLE characters ALTER COLUMN experience TYPE numeric(1000,0);
ALTER TABLE guilds ALTER COLUMN guild_exp TYPE numeric(1000,0), ALTER COLUMN deposited_exp TYPE numeric(1000,0);
ALTER TABLE guild_deposit_ledger ALTER COLUMN amount TYPE numeric(1000,0), ALTER COLUMN credited TYPE numeric(1000,0);
ALTER TABLE guild_deposit_receipts ALTER COLUMN amount TYPE numeric(1000,0), ALTER COLUMN credited TYPE numeric(1000,0);

DO $$
DECLARE old_id uuid; new_id uuid; r jsonb; changes jsonb:='{"maxLevel":1000000,"exponentialGrowth":1.001,"mobPenaltyLevel":200,"mobPenaltyMultiplier":0.5}';
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 SELECT data INTO STRICT r FROM content_definitions WHERE revision_id=old_id AND kind='combat_rules' AND definition_id='experience';
 -- Postacie powyżej końca krzywej liniowej zachowują poziom i procent paska (przy 200 próg się nie zmienia).
 -- Przy starym limicie pasek nie istniał: EXP tylko przycinamy poniżej nowego progu.
 UPDATE characters c SET state_version=c.state_version+1,experience=CASE
   WHEN c.level<(r->>'maxLevel')::int THEN floor(c.experience*n.required/ceil((r->>'exponentialBase')::float8*power((r->>'exponentialGrowth')::float8,c.level-(r->>'thirdEnd')::int))::numeric)
   ELSE LEAST(c.experience,n.required-1) END
  FROM (SELECT id,ceil((r->>'exponentialBase')::float8*power(1.001::float8,level-(r->>'thirdEnd')::int))::numeric AS required
        FROM characters WHERE level>(r->>'thirdEnd')::int) n
  WHERE c.id=n.id AND c.experience>0;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 -- Otwarte szkice z nietkniętą krzywą dostają to samo, żeby ich publikacja nie cofnęła limitu.
 UPDATE content_definitions d SET data=d.data||changes
  FROM content_revisions v WHERE d.revision_id=v.id AND (v.id=new_id OR (v.status='draft' AND d.data=r))
  AND d.kind='combat_rules' AND d.definition_id='experience';
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
