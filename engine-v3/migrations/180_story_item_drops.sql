-- Przedmioty fabularne (task [23]): drop ustawia się przy etapie questa. Pierścień Ojca przechodzi
-- z kodu na te ustawienia, dochodzi Dzwoneczek Mistrza Popo (tymczasowa grafika).
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES
  (new_id,'item','dzwonek-mistrza-popo','{"name":"Dzwoneczek Mistrza Popo","slot":"quest","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/dzwonek-mistrza-popo.png","sell":0,"sellable":false,"tradeable":false}'::jsonb)
  ON CONFLICT DO NOTHING;

 UPDATE content_definitions SET data=jsonb_set(data,'{steps,1,drop}','{"mapId":"centralForest","enemyId":"centralforest:mob:1","chancePct":10}'::jsonb)
 WHERE revision_id=new_id AND kind='quest' AND definition_id='central-forest-lost-father'
  AND data->'steps'->1->>'requirement'='item' AND data->'steps'->1->>'target'='pierscien-ojca';

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
