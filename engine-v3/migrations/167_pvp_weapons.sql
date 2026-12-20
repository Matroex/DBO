DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 VALUES
  (new_id,'item','pvp-210-staff','{"name":"Kij Burzowego Szczytu","slot":"bron","image":"assets/items/pvp-210-staff.webp","category":"pvp","requiredLevel":210,"stackable":false,"sellable":false,"sell":0,"requiredRaces":["ziemianin","saiyan"]}'::jsonb),
  (new_id,'item','pvp-260-staff','{"name":"Kij Słonecznej Kuźni","slot":"bron","image":"assets/items/pvp-260-staff.webp","category":"pvp","requiredLevel":260,"stackable":false,"sellable":false,"sell":0,"requiredRaces":["ziemianin","saiyan"]}'::jsonb),
  (new_id,'item','pvp-330-staff','{"name":"Laska Smoczego Mnicha","slot":"bron","image":"assets/items/pvp-330-staff.webp","category":"pvp","requiredLevel":330,"stackable":false,"sellable":false,"sell":0,"requiredRaces":["ziemianin","saiyan"]}'::jsonb),
  (new_id,'item','pvp-390-staff','{"name":"Kij Strażnika Czasu","slot":"bron","image":"assets/items/pvp-390-staff.webp","category":"pvp","requiredLevel":390,"stackable":false,"sellable":false,"sell":0,"requiredRaces":["ziemianin","saiyan"]}'::jsonb),
  (new_id,'item','pvp-449-staff','{"name":"Laska Władcy Gwiazd","slot":"bron","image":"assets/items/pvp-449-staff.webp","category":"pvp","requiredLevel":449,"stackable":false,"sellable":false,"sell":0,"requiredRaces":["ziemianin","saiyan"]}'::jsonb),
  (new_id,'item','pvp-500-staff','{"name":"Kij Pierwszego Smoka","slot":"bron","image":"assets/items/pvp-500-staff.webp","category":"pvp","requiredLevel":500,"stackable":false,"sellable":false,"sell":0,"requiredRaces":["ziemianin","saiyan"]}'::jsonb),
  (new_id,'item','pvp-240-universal','{"name":"Berło Zaćmienia","slot":"bron","image":"assets/items/pvp-240-universal.webp","category":"pvp","requiredLevel":240,"stackable":false,"sellable":false,"sell":0}'::jsonb),
  (new_id,'item','pvp-380-universal','{"name":"Włócznia Wieczności","slot":"bron","image":"assets/items/pvp-380-universal.webp","category":"pvp","requiredLevel":380,"stackable":false,"sellable":false,"sell":0}'::jsonb),
  (new_id,'item','pvp-210-blade','{"name":"Ostrze Lodowej Otchłani","slot":"bron","image":"assets/items/pvp-210-blade.webp","category":"pvp","requiredLevel":210,"stackable":false,"sellable":false,"sell":0,"requiredRaces":["demon-mrozu","majin"]}'::jsonb),
  (new_id,'item','pvp-260-blade','{"name":"Szabla Krwawego Księżyca","slot":"bron","image":"assets/items/pvp-260-blade.webp","category":"pvp","requiredLevel":260,"stackable":false,"sellable":false,"sell":0,"requiredRaces":["demon-mrozu","majin"]}'::jsonb),
  (new_id,'item','pvp-330-blade','{"name":"Miecz Upadłego Strażnika","slot":"bron","image":"assets/items/pvp-330-blade.webp","category":"pvp","requiredLevel":330,"stackable":false,"sellable":false,"sell":0,"requiredRaces":["demon-mrozu","majin"]}'::jsonb),
  (new_id,'item','pvp-390-blade','{"name":"Ostrze Rozdarcia","slot":"bron","image":"assets/items/pvp-390-blade.webp","category":"pvp","requiredLevel":390,"stackable":false,"sellable":false,"sell":0,"requiredRaces":["demon-mrozu","majin"]}'::jsonb),
  (new_id,'item','pvp-449-blade','{"name":"Miecz Pustki","slot":"bron","image":"assets/items/pvp-449-blade.webp","category":"pvp","requiredLevel":449,"stackable":false,"sellable":false,"sell":0,"requiredRaces":["demon-mrozu","majin"]}'::jsonb),
  (new_id,'item','pvp-500-blade','{"name":"Ostrze Końca Światów","slot":"bron","image":"assets/items/pvp-500-blade.webp","category":"pvp","requiredLevel":500,"stackable":false,"sellable":false,"sell":0,"requiredRaces":["demon-mrozu","majin"]}'::jsonb),
  (new_id,'item','pvp-460-universal','{"name":"Miecz Siedmiu Niebios","slot":"bron","image":"assets/items/pvp-460-universal.webp","category":"pvp","requiredLevel":460,"stackable":false,"sellable":false,"sell":0}'::jsonb),
  (new_id,'item','pvp-500-universal','{"name":"Berło Stworzenia","slot":"bron","image":"assets/items/pvp-500-universal.webp","category":"pvp","requiredLevel":500,"stackable":false,"sellable":false,"sell":0}'::jsonb),
  (new_id,'item','pvp-210-whip','{"name":"Bicz Ciernistej Doliny","slot":"bron","image":"assets/items/pvp-210-whip.webp","category":"pvp","requiredLevel":210,"stackable":false,"sellable":false,"sell":0,"requiredRace":"nameczanin"}'::jsonb),
  (new_id,'item','pvp-260-whip','{"name":"Bicz Pustynnego Węża","slot":"bron","image":"assets/items/pvp-260-whip.webp","category":"pvp","requiredLevel":260,"stackable":false,"sellable":false,"sell":0,"requiredRace":"nameczanin"}'::jsonb),
  (new_id,'item','pvp-330-whip','{"name":"Łańcuch Gromu","slot":"bron","image":"assets/items/pvp-330-whip.webp","category":"pvp","requiredLevel":330,"stackable":false,"sellable":false,"sell":0,"requiredRace":"nameczanin"}'::jsonb),
  (new_id,'item','pvp-390-whip','{"name":"Bicz Smoczego Kła","slot":"bron","image":"assets/items/pvp-390-whip.webp","category":"pvp","requiredLevel":390,"stackable":false,"sellable":false,"sell":0,"requiredRace":"nameczanin"}'::jsonb),
  (new_id,'item','pvp-449-whip','{"name":"Bicz Gwiezdnej Burzy","slot":"bron","image":"assets/items/pvp-449-whip.webp","category":"pvp","requiredLevel":449,"stackable":false,"sellable":false,"sell":0,"requiredRace":"nameczanin"}'::jsonb),
  (new_id,'item','pvp-500-whip','{"name":"Bicz Pradawnego Smoka","slot":"bron","image":"assets/items/pvp-500-whip.webp","category":"pvp","requiredLevel":500,"stackable":false,"sellable":false,"sell":0,"requiredRace":"nameczanin"}'::jsonb);

 UPDATE content_definitions d SET data=d.data || jsonb_build_object(
   'base',t.stats,'growth','{"default":{"perLevel":1}}'::jsonb,
   'qualityIds','["common","uncommon","rare","epic","legendary"]'::jsonb,'defaultQualityId','common')
 FROM (VALUES
  (1,'{"attackValuePct":1}'::jsonb),
  (50,'{"attackValuePct":1}'::jsonb),
  (100,'{"attackValuePct":1,"techniqueValuePct":1}'::jsonb),
  (120,'{"attackValuePct":1,"techniqueValuePct":1}'::jsonb),
  (150,'{"attackValuePct":2,"techniqueValuePct":1}'::jsonb),
  (175,'{"attackValuePct":2,"techniqueValuePct":1}'::jsonb),
  (210,'{"attackValuePct":2,"techniqueValuePct":1,"critChance":1}'::jsonb),
  (240,'{"attackValuePct":2,"techniqueValuePct":2,"critChance":1}'::jsonb),
  (260,'{"attackValuePct":2,"techniqueValuePct":2,"critChance":1,"techniqueCritChance":1}'::jsonb),
  (330,'{"attackValuePct":2,"techniqueValuePct":2,"critChance":2,"techniqueCritChance":1,"critDamage":1}'::jsonb),
  (380,'{"attackValuePct":2,"techniqueValuePct":2,"critChance":2,"techniqueCritChance":2,"critDamage":1}'::jsonb),
  (390,'{"attackValuePct":2,"techniqueValuePct":2,"critChance":2,"techniqueCritChance":2,"critDamage":1,"techniqueCritDamage":1}'::jsonb),
  (449,'{"attackValuePct":3,"techniqueValuePct":3,"critChance":2,"techniqueCritChance":2,"critDamage":2,"techniqueCritDamage":2}'::jsonb),
  (460,'{"attackValuePct":3,"techniqueValuePct":3,"critChance":3,"techniqueCritChance":3,"critDamage":2,"techniqueCritDamage":2}'::jsonb),
  (500,'{"attackValuePct":3,"techniqueValuePct":3,"critChance":3,"techniqueCritChance":3,"critDamage":3,"techniqueCritDamage":3}'::jsonb)
 ) AS t(lvl,stats)
 WHERE d.revision_id=new_id AND d.kind='item' AND d.data->>'category'='pvp'
  AND d.data->>'slot'='bron' AND (d.data->>'requiredLevel')::int=t.lvl
  AND d.definition_id IN ('magiczny-kij','ostrze-zniewolenia','mroczny-bicz','zaczarowany-czarny-kij','kij-mistrza-wierzy','krwawe-ostrze','bicz-demona','laska-mistrza-wierzy','kij-wladcy','ostrze-krola','bicz-czerwonego-sznura-losu','laska-wszechmogacego','boski-kij','ostrze-wygnanca','bicz-nameczan','blogoslawiony-miecz','pvp-210-staff','pvp-260-staff','pvp-330-staff','pvp-390-staff','pvp-449-staff','pvp-500-staff','pvp-240-universal','pvp-380-universal','pvp-210-blade','pvp-260-blade','pvp-330-blade','pvp-390-blade','pvp-449-blade','pvp-500-blade','pvp-460-universal','pvp-500-universal','pvp-210-whip','pvp-260-whip','pvp-330-whip','pvp-390-whip','pvp-449-whip','pvp-500-whip');

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
