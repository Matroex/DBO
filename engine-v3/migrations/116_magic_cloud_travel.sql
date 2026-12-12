-- Szybka podróż: lot w toku, odwiedzone mapy, przedmiot Magiczna Chmurka i reguły podróży.
CREATE TABLE character_travel (
 character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
 map_id text NOT NULL CHECK(length(map_id) BETWEEN 1 AND 128),
 x double precision NOT NULL,
 y double precision NOT NULL,
 arrives_at timestamptz NOT NULL
);
CREATE TABLE character_visited_maps (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 map_id text NOT NULL,
 PRIMARY KEY (character_id,map_id)
);
-- Każda droga na mapę (pieszo, portal, quest, GM, chmurka) przechodzi przez tę tabelę.
CREATE FUNCTION remember_visited_map() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO character_visited_maps(character_id,map_id) VALUES(NEW.character_id,NEW.map_id) ON CONFLICT DO NOTHING;
 RETURN NEW;
END $$;
CREATE TRIGGER world_location_visited AFTER INSERT OR UPDATE OF map_id ON character_world_location FOR EACH ROW EXECUTE FUNCTION remember_visited_map();
-- Obecne postacie: mapa, na której stoją, oraz mapy z już zaliczonych etapów questów.
INSERT INTO character_visited_maps(character_id,map_id) SELECT character_id,map_id FROM character_world_location ON CONFLICT DO NOTHING;
INSERT INTO character_visited_maps(character_id,map_id)
SELECT s.character_id,COALESCE(d.data->'steps'->s.step_index->>'mapId',d.data->>'mapId')
FROM character_quest_step_claims s
JOIN character_quest_progress p ON p.character_id=s.character_id AND p.quest_id=s.quest_id
JOIN content_definitions d ON d.revision_id=p.revision_id AND d.kind='quest' AND d.definition_id=p.quest_id
WHERE COALESCE(d.data->'steps'->s.step_index->>'mapId',d.data->>'mapId') IS NOT NULL
ON CONFLICT DO NOTHING;
-- true = postać wciąż leci; lot, którego czas minął, kończy się tutaj.
CREATE FUNCTION settle_travel(hero uuid) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE t character_travel%ROWTYPE;
BEGIN
 SELECT * INTO t FROM character_travel WHERE character_id=hero FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 IF t.arrives_at>clock_timestamp() THEN RETURN true; END IF;
 UPDATE character_world_location SET map_id=t.map_id,position_x=t.x,position_y=t.y,position_at=clock_timestamp(),updated_at=clock_timestamp(),encounter_zone=NULL WHERE character_id=hero;
 DELETE FROM character_travel WHERE character_id=hero;
 RETURN false;
END $$;
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published';
 INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES
 (new_id,'item','magiczna-chmurka','{"name":"Magiczna Chmurka","slot":"quest","stackable":false,"sellable":false,"requiredLevel":1,"qualityIds":["common"],"base":{},"image":"assets/items/magiczna-chmurka.png","description":"Odblokowuje Szybką podróż (Aktywności → Szybka podróż)."}'::jsonb),
 (new_id,'combat_rules','travel','{"baseSeconds":30,"stepSeconds":60,"maps":[{"mapId":"island","category":"treningowe"},{"mapId":"forest","category":"expowiska"},{"mapId":"mountain","category":"expowiska"},{"mapId":"stadium","category":"fabularne"},{"mapId":"centralForest","category":"expowiska"},{"mapId":"forestEdge","category":"fabularne"},{"mapId":"highTowerForest","category":"expowiska"},{"mapId":"mountainLake","category":"expowiska"},{"mapId":"mountainTown","category":"miasta"},{"mapId":"metropolis","category":"miasta"},{"mapId":"armyBase","category":"fabularne"},{"mapId":"nowa-mapa-3","category":"expowiska"},{"mapId":"centralSector","category":"expowiska"},{"mapId":"banditLand","category":"expowiska"},{"mapId":"nowa-mapa-4","category":"expowiska"},{"mapId":"nowa-mapa-6","category":"expowiska"},{"mapId":"nowa-mapa-7","category":"expowiska"},{"mapId":"laguna","category":"wylaczona"}]}'::jsonb)
 ON CONFLICT DO NOTHING;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
