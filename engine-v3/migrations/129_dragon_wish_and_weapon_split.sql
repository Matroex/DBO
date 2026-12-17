-- Smocze Życzenie (ochrona przedmiotu PvP przed spaleniem) i rozdzielenie broni na PvM i PvP.
-- Bronie dodane wcześniej w kreatorze (z ceną skupu) stają się bronią PvP; reszta zostaje PvM.
DO $$
DECLARE old_id uuid; new_id uuid; pvp_weapons text[]:=ARRAY[
 'magiczny-kij','ostrze-zniewolenia','mroczny-bicz','zaczarowany-czarny-kij','kij-mistrza-wierzy','krwawe-ostrze','bicz-demona','laska-mistrza-wierzy',
 'kij-wladcy','ostrze-krola','bicz-czerwonego-sznura-losu','laska-wszechmogacego','boski-kij','ostrze-wygnanca','bicz-nameczan','blogoslawiony-miecz'];
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 UPDATE content_definitions SET data=jsonb_set(data,'{category}','"pvp"')
  WHERE revision_id=new_id AND kind='item' AND definition_id=ANY(pvp_weapons) AND data->>'slot'='bron';
 -- Założona broń trafia do zestawu, do którego teraz należy, o ile jest tam wolne miejsce; inaczej zostaje i czeka na zdjęcie.
 UPDATE inventory_items i SET equipment_slot='pvp:bron'
  WHERE i.definition_id=ANY(pvp_weapons) AND i.equipment_slot='main:bron'
   AND NOT EXISTS(SELECT 1 FROM inventory_items o WHERE o.character_id=i.character_id AND o.equipment_slot='pvp:bron');
 UPDATE inventory_items i SET equipment_slot='main:bron'
  WHERE i.equipment_slot='pvp:bron' AND NOT (i.definition_id=ANY(pvp_weapons))
   AND EXISTS(SELECT 1 FROM content_definitions d WHERE d.revision_id=new_id AND d.kind='item' AND d.definition_id=i.definition_id AND d.data->>'slot'='bron' AND d.data->>'category' IS DISTINCT FROM 'pvp')
   AND NOT EXISTS(SELECT 1 FROM inventory_items o WHERE o.character_id=i.character_id AND o.equipment_slot='main:bron');
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES
 (new_id,'item','smocze-zyczenie','{"name":"Smocze Życzenie","slot":"uzytkowy","stackable":true,"requiredLevel":1,"qualityIds":["common"],"base":{},"sell":0,"sellable":false,"description":"Chroni przedmiot PvP przed spaleniem podczas ulepszania. Przeciągnij je na przedmiot PvP w Ekwipunku, Ulepszaniu albo Kowalstwie."}'::jsonb);
 -- Ten sam drop co plany i czipy: tabela ukryta, od 100 poziomu postaci.
 UPDATE content_definitions SET data=jsonb_set(data,'{rows}',COALESCE(data->'rows','[]'::jsonb)||'[{"itemId":"smocze-zyczenie","quantity":1,"chancePct":0.001}]'::jsonb)
  WHERE revision_id=new_id AND kind='loot_table' AND definition_id='world_hidden';
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
