DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published';
 INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES(new_id,'pickup','north-pickup-ball','{"id":"north-pickup-ball","mapId":"mountainLake","itemId":"quest-three-star-ball","x":720,"y":784,"amount":1,"when":"accepted","questId":"north-journey","stage":3}'::jsonb) ON CONFLICT DO NOTHING;
 UPDATE content_definitions SET data=data #- '{steps,3,legacyPickup}' WHERE revision_id=new_id AND kind='quest' AND definition_id='north-journey' AND data#>'{steps,3,legacyPickup}'='{"itemId":"quest-three-star-ball","x":720,"y":784,"claimId":"north-pickup-ball"}'::jsonb;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
