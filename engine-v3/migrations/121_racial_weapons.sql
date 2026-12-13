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
 (new_id,'item','magiczny-kij','{"name":"Magiczny Kij","slot":"bron","stackable":false,"requiredLevel":1,"requiredRaces":["ziemianin","saiyan"],"qualityIds":["common"],"base":{},"image":"assets/items/magiczny-kij.png"}'::jsonb),
 (new_id,'item','ostrze-zniewolenia','{"name":"Ostrze Zniewolenia","slot":"bron","stackable":false,"requiredLevel":1,"requiredRaces":["demon-mrozu","majin"],"qualityIds":["common"],"base":{},"image":"assets/items/ostrze-zniewolenia.png"}'::jsonb),
 (new_id,'item','mroczny-bicz','{"name":"Mroczny bicz","slot":"bron","stackable":false,"requiredLevel":1,"requiredRace":"nameczanin","qualityIds":["common"],"base":{},"image":"assets/items/mroczny-bicz.png"}'::jsonb),
 (new_id,'item','zaczarowany-czarny-kij','{"name":"Zaczarowany Czarny Kij","slot":"bron","stackable":false,"requiredLevel":1,"description":"Boski Item","qualityIds":["common"],"base":{},"image":"assets/items/zaczarowany-czarny-kij.png"}'::jsonb),
 (new_id,'item','kij-mistrza-wierzy','{"name":"Kij Mistrza Wierzy","slot":"bron","stackable":false,"requiredLevel":50,"requiredRaces":["ziemianin","saiyan"],"qualityIds":["common"],"base":{},"image":"assets/items/kij-mistrza-wierzy.png"}'::jsonb),
 (new_id,'item','krwawe-ostrze','{"name":"Krwawe ostrze","slot":"bron","stackable":false,"requiredLevel":50,"requiredRaces":["demon-mrozu","majin"],"qualityIds":["common"],"base":{},"image":"assets/items/krwawe-ostrze.png"}'::jsonb),
 (new_id,'item','bicz-demona','{"name":"Bicz Demona","slot":"bron","stackable":false,"requiredLevel":50,"requiredRace":"nameczanin","qualityIds":["common"],"base":{},"image":"assets/items/bicz-demona.png"}'::jsonb),
 (new_id,'item','laska-mistrza-wierzy','{"name":"Laska Mistrza Wierzy","slot":"bron","stackable":false,"requiredLevel":50,"description":"Boski Item","qualityIds":["common"],"base":{},"image":"assets/items/laska-mistrza-wierzy.png"}'::jsonb),
 (new_id,'item','kij-wladcy','{"name":"Kij władcy","slot":"bron","stackable":false,"requiredLevel":100,"requiredRaces":["ziemianin","saiyan"],"qualityIds":["common"],"base":{},"image":"assets/items/kij-wladcy.png"}'::jsonb),
 (new_id,'item','ostrze-krola','{"name":"Ostrze króla","slot":"bron","stackable":false,"requiredLevel":100,"requiredRaces":["demon-mrozu","majin"],"qualityIds":["common"],"base":{},"image":"assets/items/ostrze-krola.png"}'::jsonb),
 (new_id,'item','bicz-czerwonego-sznura-losu','{"name":"Bicz czerwonego sznura losu","slot":"bron","stackable":false,"requiredLevel":100,"requiredRace":"nameczanin","qualityIds":["common"],"base":{},"image":"assets/items/bicz-czerwonego-sznura-losu.png"}'::jsonb),
 (new_id,'item','laska-wszechmogacego','{"name":"Laska Wszechmogącego","slot":"bron","stackable":false,"requiredLevel":120,"description":"Boski Item","qualityIds":["common"],"base":{},"image":"assets/items/laska-wszechmogacego.png"}'::jsonb),
 (new_id,'item','boski-kij','{"name":"Boski kij","slot":"bron","stackable":false,"requiredLevel":150,"requiredRaces":["ziemianin","saiyan"],"qualityIds":["common"],"base":{},"image":"assets/items/boski-kij.png"}'::jsonb),
 (new_id,'item','ostrze-wygnanca','{"name":"Ostrze Wygnańca","slot":"bron","stackable":false,"requiredLevel":150,"requiredRaces":["demon-mrozu","majin"],"qualityIds":["common"],"base":{},"image":"assets/items/ostrze-wygnanca.png"}'::jsonb),
 (new_id,'item','bicz-nameczan','{"name":"Bicz nameczan","slot":"bron","stackable":false,"requiredLevel":150,"requiredRace":"nameczanin","qualityIds":["common"],"base":{},"image":"assets/items/bicz-nameczan.png"}'::jsonb),
 (new_id,'item','blogoslawiony-miecz','{"name":"Błogosławiony miecz","slot":"bron","stackable":false,"requiredLevel":175,"description":"Boski Item","qualityIds":["common"],"base":{},"image":"assets/items/blogoslawiony-miecz.png"}'::jsonb);
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
