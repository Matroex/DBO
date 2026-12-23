-- [49] Księgi techniki i rozwoju: postęp czytania, rasa obcej techniki, przedmioty i szanse edytowalne w kreatorze.
CREATE TABLE character_technique_books (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 technique_id text NOT NULL,
 successes smallint NOT NULL DEFAULT 0 CHECK(successes BETWEEN 0 AND 10),
 last_read_day date,
 PRIMARY KEY(character_id,technique_id)
);
-- Technika zdobyta z ksiąg działa niezależnie od rasy.
ALTER TABLE character_techniques ADD COLUMN from_book boolean NOT NULL DEFAULT false;

DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,'item',b.prefix||t.definition_id,jsonb_build_object(
   'name',b.label||' '||(t.data->>'name'),'slot','uzytkowy','image',b.image,'base','{}'::jsonb,'stackable',true,'sellable',false,'sell',0,
   'qualityIds','["common"]'::jsonb,'defaultQualityId','common','requiredLevel',1,'description',b.description)
 FROM content_definitions t CROSS JOIN (VALUES
  ('ksiega-techniki-','Księga','assets/items/ksiega-techniki.png','Przeczytanie dodaje technikę jako zablokowaną. Odblokujesz ją Księgami rozwoju.'),
  ('ksiega-rozwoju-','Księga rozwoju','assets/items/ksiega-rozwoju-techniki.png','10 udanych czytań odblokowuje technikę. Jedno czytanie dziennie na technikę; nieudane zużywa księgę.')
 ) AS b(prefix,label,image,description)
 WHERE t.revision_id=new_id AND t.kind='technique' AND COALESCE(t.data->>'kind','active')='active'
 ON CONFLICT DO NOTHING;

 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES
  (new_id,'item','miniaturowy-cofacz-czasu','{"name":"Miniaturowy cofacz czasu","slot":"uzytkowy","image":"assets/items/miniaturowy-cofacz-czasu.png","base":{},"stackable":true,"sellable":false,"sell":0,"qualityIds":["common"],"defaultQualityId":"common","requiredLevel":1,"description":"Cofa dzienny limit czytania wszystkich Ksiąg rozwoju. Gdy nie ma czego cofać, nie zużywa się."}'),
  (new_id,'combat_rules','technique_books','{"firstChancePct":90,"lastChancePct":40}')
 ON CONFLICT DO NOTHING;

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
