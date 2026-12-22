-- Ikony łowienia w nowej rewizji i otwartych szkicach.
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 UPDATE content_definitions d
 SET data=jsonb_set(d.data,'{image}',to_jsonb('assets/items/'||d.definition_id||'.png'))
 FROM content_revisions r WHERE d.revision_id=r.id AND r.status='draft'
 AND d.kind='item' AND coalesce(d.data->>'image','')=''
 AND d.definition_id IN ('malz','osci','perla','perla-bogow','perla-smoka','perla-zniszczenia','przyneta-drobne-ryby','przyneta-kukurydza','przyneta-mieszanka','przyneta-robaki','ryba-karp','ryba-pstrag','ryba-sum','ryba-szczupak','smazona-karp','smazona-pstrag','smazona-sum','smazona-szczupak','wedka','zabita-karp','zabita-pstrag','zabita-sum','zabita-szczupak');
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
