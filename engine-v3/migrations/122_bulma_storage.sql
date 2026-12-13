-- Bulma: wspólny magazyn konta (account_id) i kapsuła postaci (character_id).
-- Osobna tabela, żeby rynek, questy i kowal nigdy nie widziały schowanych rzeczy.
CREATE TABLE stored_items (
 id uuid PRIMARY KEY,
 account_id uuid REFERENCES accounts(id) ON DELETE CASCADE,
 character_id uuid REFERENCES characters(id) ON DELETE CASCADE,
 definition_id text NOT NULL,
 quality_id text NOT NULL,
 upgrade_level integer NOT NULL DEFAULT 0 CHECK(upgrade_level>=0),
 quantity bigint NOT NULL DEFAULT 1 CHECK(quantity>0),
 cell integer NOT NULL CHECK(cell>=0),
 attributes jsonb NOT NULL DEFAULT '{}' CHECK(jsonb_typeof(attributes)='object'),
 CHECK((account_id IS NULL)<>(character_id IS NULL))
);
CREATE INDEX stored_items_account ON stored_items(account_id,cell) WHERE account_id IS NOT NULL;
CREATE INDEX stored_items_character ON stored_items(character_id,cell) WHERE character_id IS NOT NULL;
CREATE TABLE character_storage (
 character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
 warehouse boolean NOT NULL DEFAULT false,
 capsule_level integer CHECK(capsule_level>=0)
);
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES
 (new_id,'item','kapsula-cc','{"name":"Kapsuła CC","slot":"uzytkowy","stackable":false,"requiredLevel":1,"qualityIds":["common"],"base":{},"sellable":false,"tradeable":false,"image":"assets/items/kapsula-przenosna.png","description":"Przenośny magazyn. Otwórz ją w ekwipunku."}'::jsonb),
 (new_id,'combat_rules','keepers','{"keepers":[],"warehousePrice":1000000,"warehouseText":"Magazyn jest wspólny dla wszystkich Twoich postaci. Pierwsze otwarcie kosztuje.","capsulePrice":10000000,"capsuleText":"Przynieś mi Specjalną Kapsułę CC i opłatę, a zrobię z niej przenośny magazyn.","ingredientId":"special-cc-capsule","upgradePrices":[20000000,40000000,60000000,80000000,100000000],"baseSlots":30,"upgradeSlots":6}')
 ON CONFLICT DO NOTHING;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
