DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published';
 INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES(new_id,'combat_rules','usable_items','{"containers":{"quest-starter-gift":[{"itemId":"starter-blue-kimono","quantity":1},{"itemId":"starter-red-staff","quantity":1},{"itemId":"starter-white-belt","quantity":1},{"itemId":"starter-black-boots","quantity":1},{"itemId":"senzu-bean-bag","quantity":2}],"senzu-bean-bag":[{"itemId":"zen-bean-red","quantity":600},{"itemId":"zen-bean-blue","quantity":100},{"itemId":"zen-bean-purple","quantity":50},{"itemId":"zen-bean-green","quantity":50}],"skrzynia-lesnego-wojownika":[{"itemId":"george","quantity":1}]},"shop":{"enabled":true,"price":1}}'::jsonb) ON CONFLICT DO NOTHING;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
