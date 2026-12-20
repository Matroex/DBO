DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,'item',slug,definition FROM (VALUES
  ('pvp-1-buty','{"name":"Skórzane Trzewiki","image":"assets/items/pvp-1-buty.png","slot":"buty","category":"pvp","requiredLevel":1,"stackable":false,"qualityIds":["common","uncommon","rare","epic","legendary"],"defaultQualityId":"common","sellable":false,"sell":0,"base":{"defensePct":1},"growth":{"default":{"perLevel":1}}}'::jsonb),
  ('pvp-50-buty','{"name":"Buty Treningowe","image":"assets/items/pvp-50-buty.png","slot":"buty","category":"pvp","requiredLevel":50,"stackable":false,"qualityIds":["common","uncommon","rare","epic","legendary"],"defaultQualityId":"common","sellable":false,"sell":0,"base":{"allStatsPct":1},"growth":{"default":{"perLevel":1}}}'::jsonb),
  ('pvp-70-buty','{"name":"Buty Kowalskie","image":"assets/items/pvp-70-buty.png","slot":"buty","category":"pvp","requiredLevel":70,"stackable":false,"qualityIds":["common","uncommon","rare","epic","legendary"],"defaultQualityId":"common","sellable":false,"sell":0,"base":{"upgradeChancePct":1},"growth":{"default":{"perLevel":1}}}'::jsonb),
  ('pvp-100-buty','{"name":"Niebiańskie Buty","image":"assets/items/pvp-100-buty.png","slot":"buty","category":"pvp","requiredLevel":100,"stackable":false,"qualityIds":["common","uncommon","rare","epic","legendary"],"defaultQualityId":"common","sellable":false,"sell":0,"base":{"defensePct":2,"allStatsPct":2,"damageReductionPct":1},"growth":{"default":{"perLevel":1}}}'::jsonb),
  ('pvp-125-buty','{"name":"Pozłacane Buty","image":"assets/items/pvp-125-buty.png","slot":"buty","category":"pvp","requiredLevel":125,"stackable":false,"qualityIds":["common","uncommon","rare","epic","legendary"],"defaultQualityId":"common","sellable":false,"sell":0,"base":{"maxHpPct":1,"maxKiPct":1},"growth":{"default":{"perLevel":1}}}'::jsonb),
  ('pvp-160-buty','{"name":"Buty Mistrza Sztuk Walk","image":"assets/items/pvp-160-buty.png","slot":"buty","category":"pvp","requiredLevel":160,"stackable":false,"qualityIds":["common","uncommon","rare","epic","legendary"],"defaultQualityId":"common","sellable":false,"sell":0,"base":{"allStatsPct":3,"armorPenetration":1,"techniqueDamageBonusPct":1},"growth":{"default":{"perLevel":1}}}'::jsonb),
  ('pvp-200-buty','{"name":"Buty Szeptu","image":"assets/items/pvp-200-buty.png","slot":"buty","category":"pvp","requiredLevel":200,"stackable":false,"qualityIds":["common","uncommon","rare","epic","legendary"],"defaultQualityId":"common","sellable":false,"sell":0,"base":{"extraTechniqueReductionPct":1,"damageReductionPct":1},"growth":{"default":{"perLevel":1}}}'::jsonb),
  ('pvp-240-buty','{"name":"Wysokie Kozaki","image":"assets/items/pvp-240-buty.png","slot":"buty","category":"pvp","requiredLevel":240,"stackable":false,"qualityIds":["common","uncommon","rare","epic","legendary"],"defaultQualityId":"common","sellable":false,"sell":0,"base":{"defensePct":5,"allStatsPct":1},"growth":{"default":{"perLevel":1}}}'::jsonb),
  ('pvp-300-buty','{"name":"Buty Kosmicznych Wojowników","image":"assets/items/pvp-300-buty.png","slot":"buty","category":"pvp","requiredLevel":300,"stackable":false,"qualityIds":["common","uncommon","rare","epic","legendary"],"defaultQualityId":"common","sellable":false,"sell":0,"base":{"attackValuePct":1,"techniqueValuePct":1,"critDamage":1,"techniqueCritDamage":1},"growth":{"default":{"perLevel":1}}}'::jsonb),
  ('pvp-350-buty','{"name":"Opancerzone Buty","image":"assets/items/pvp-350-buty.png","slot":"buty","category":"pvp","requiredLevel":350,"stackable":false,"qualityIds":["common","uncommon","rare","epic","legendary"],"defaultQualityId":"common","sellable":false,"sell":0,"base":{"defensePct":6,"maxHpPct":3,"maxKiPct":3,"endurancePct":1},"growth":{"default":{"perLevel":1}}}'::jsonb),
  ('pvp-400-buty','{"name":"Buty Władcy Światów","image":"assets/items/pvp-400-buty.png","slot":"buty","category":"pvp","requiredLevel":400,"stackable":false,"qualityIds":["common","uncommon","rare","epic","legendary"],"defaultQualityId":"common","sellable":false,"sell":0,"base":{"critChance":1,"techniqueCritChance":1,"allStatsPct":1},"growth":{"default":{"perLevel":1}}}'::jsonb),
  ('pvp-449-buty','{"name":"Buty Niebiańskiej Kontroli","image":"assets/items/pvp-449-buty.png","slot":"buty","category":"pvp","requiredLevel":449,"stackable":false,"qualityIds":["common","uncommon","rare","epic","legendary"],"defaultQualityId":"common","sellable":false,"sell":0,"base":{"trainingResultPct":1,"trainingBaseBonusPercent":1},"growth":{"default":{"perLevel":1}}}'::jsonb),
  ('pvp-500-buty','{"name":"Buty Wybrańca","image":"assets/items/pvp-500-buty.png","slot":"buty","category":"pvp","requiredLevel":500,"stackable":false,"qualityIds":["common","uncommon","rare","epic","legendary"],"defaultQualityId":"common","sellable":false,"sell":0,"base":{"defensePct":5,"attackValuePct":5,"techniqueValuePct":5,"allStatsPct":5},"growth":{"default":{"perLevel":1}}}'::jsonb)
 ) AS items(slug,definition);
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
