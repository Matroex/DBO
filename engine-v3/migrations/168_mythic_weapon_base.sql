DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 -- Tylko istniejące bonusy bazowe, przed ulepszeniem i mnożnikiem jakości.
 UPDATE content_definitions d SET data=jsonb_set(d.data,'{base}',(
   SELECT jsonb_object_agg(k,v::numeric+2) FROM jsonb_each_text(d.data->'base') AS b(k,v)
 ))
 WHERE revision_id=new_id AND kind='item' AND data->>'slot'='bron' AND data->>'category'='pvp'
   AND definition_id IN (
    'zaczarowany-czarny-kij','laska-mistrza-wierzy','laska-wszechmogacego','blogoslawiony-miecz',
    'pvp-240-universal','pvp-380-universal','pvp-460-universal','pvp-500-universal'
   );

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
