-- Ikona pustej Skrzyni Postaci (task [15g]) w nowej rewizji i otwartych szkicach; ikonę zapakowanej dokleja describeBoxes.
-- Grafikę zmienioną w kreatorze zostawiamy.
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 UPDATE content_definitions d
 SET data=jsonb_set(d.data,'{image}','"assets/items/skrzynia-postaci-pusta.png"')
 FROM content_revisions r WHERE d.revision_id=r.id AND (r.id=new_id OR r.status='draft')
 AND d.kind='item' AND d.definition_id='skrzynia-postaci' AND d.data->>'image'='assets/items/turniej-skrzynka-duza.png';
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
