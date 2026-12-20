DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 -- Separate IDs keep stacks, drops and existing recipes independent.
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,'item',definition_id||'-plus',
        data||jsonb_build_object('name',rtrim(data->>'name')||' +')
 FROM content_definitions
 WHERE revision_id=old_id AND kind='item' AND data->>'slot'='materiał'
   AND definition_id NOT LIKE 'smith-%'
   AND definition_id NOT IN ('upgrade-reforger','dragon-ball-dust')
   AND definition_id NOT LIKE 'dragon-ball-dust-%'
   AND definition_id NOT LIKE '%-plus' AND rtrim(data->>'name') NOT LIKE '%+';
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
