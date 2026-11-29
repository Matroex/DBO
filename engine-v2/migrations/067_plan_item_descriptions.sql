-- Preserve legacy tooltips without changing item mechanics or drop rates.
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published';
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 UPDATE content_definitions d SET data=d.data || jsonb_build_object('description',v.description)
 FROM (VALUES
 ('reinforcement-plans','Dodaje dodatkowy bonus do ekwipunku'),
 ('change-scroll','Losuje ponownie wszystkie dodane bonusy przedmiotu. Przeciągnij na wyposażenie w inwentarzu.'),
 ('addition-chip','Dodaje bonusy do Chi, symboli, strojów treningowych, esencji i scouterów.'),
 ('updating-chip','Losuje ponownie bonusy dodane Czipem dodania. Przeciągnij na zmodyfikowany przedmiot w inwentarzu.')
 ) AS v(id,description)
 WHERE d.revision_id=new_id AND d.kind='item' AND d.definition_id=v.id;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
