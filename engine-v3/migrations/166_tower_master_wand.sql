DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 UPDATE content_definitions SET data=jsonb_set(data,'{name}',to_jsonb('Laska Mistrza Wieży'::text))
 WHERE revision_id=new_id AND kind='item' AND definition_id='laska-mistrza-wierzy'
   AND data->>'name'='Laska Mistrza Wierzy';

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
