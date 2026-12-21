-- Zagubiony Zwój wzmocnienia (bonusy 5-7, zawsze 100%) i Zagubiony kamień zmiany (losuje te bonusy od nowa).
-- Nie do sprzedaży i handlu; sprzedaje je dopiero premium sklep.
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES
 (new_id,'item','lost-enhancement-scroll',jsonb_build_object(
  'name','Zagubiony Zwój wzmocnienia','slot','materiał','stackable',true,'requiredLevel',1,
  'qualityIds',jsonb_build_array('common'),'defaultQualityId','common','base','{}'::jsonb,
  'image','assets/items/zagubiony-zwoj-wzmocnienia.png','sell',0,'sellable',false,'tradeable',false,
  'description','Dodaje bonus 5, 6 albo 7 do wyposażenia PvM i PvP. Zawsze się udaje, a bonusy są wyraźnie silniejsze od zwykłych. Przeciągnij na wyposażenie w ekwipunku.')),
 (new_id,'item','lost-change-stone',jsonb_build_object(
  'name','Zagubiony kamień zmiany','slot','materiał','stackable',true,'requiredLevel',1,
  'qualityIds',jsonb_build_array('common'),'defaultQualityId','common','base','{}'::jsonb,
  'image','assets/items/zagubiony-kamien-zmiany.png','sell',0,'sellable',false,'tradeable',false,
  'description','Losuje ponownie bonusy 5-7 dodane Zagubionym Zwojem wzmocnienia (tyle, ile przedmiot ich ma). Przeciągnij na wyposażenie w ekwipunku.'));

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
