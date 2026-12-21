DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,
  CASE WHEN kind='item' AND definition_id IN (
   'buty-odrzutowe',
   'kula-doswiadczenia',
   'smoczy-radar-precyzyjny',
   'umowa-handlarza',
   'magiczna-fasolka',
   'fragmenty-chmurki',
   'quest-material-chest',
   'quest-potara-earrings',
   'high-tower-chest',
   'guardian-chest',
   'buty-odrzutowe-14','buty-odrzutowe-30',
   'kula-doswiadczenia-14','kula-doswiadczenia-30',
   'smoczy-radar-precyzyjny-14','smoczy-radar-precyzyjny-30',
   'umowa-handlarza-14','umowa-handlarza-30'
  ) THEN jsonb_set(data,'{image}',to_jsonb('assets/items/'||regexp_replace(definition_id,'-(14|30)$','')||'.png'))
  ELSE data END
 FROM content_definitions WHERE revision_id=old_id;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
