CREATE TABLE character_ki_particle_drops (
 character_id uuid REFERENCES characters(id) ON DELETE CASCADE,
 drop_day date NOT NULL,
 amount integer NOT NULL CHECK(amount BETWEEN 1 AND 150),
 PRIMARY KEY(character_id,drop_day)
);

DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 VALUES(new_id,'item','ki-particle','{"name":"Uśpiona cząstka Energii KI","slot":"uzytkowy","stackable":true,"requiredLevel":1,"image":"assets/items/ki-particle.webp","description":"Otwórz, aby otrzymać jedną z ośmiu losowych energii KI w jakości uśpionej.","qualityIds":["common"],"defaultQualityId":"common","base":{},"sell":0,"sellable":false,"tradeable":false}'::jsonb);
 UPDATE content_definitions SET data=jsonb_insert(data,'{rows,-1}','{"itemId":"ki-particle","quantity":1,"chancePct":0.01}'::jsonb,true)
 WHERE revision_id=new_id AND kind='loot_table' AND definition_id='world_hidden' AND data->>'minimumPlayerLevel'='100';
 IF NOT FOUND THEN RAISE EXCEPTION 'Missing level 100 world_hidden table'; END IF;

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
