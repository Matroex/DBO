-- Kwatera gildii (etap 1): punkty gildii, uprawnienia, pozycja „cienia”, potwory i boss kwatery.
ALTER TABLE guilds ADD COLUMN guild_points numeric(40,0) NOT NULL DEFAULT 0 CHECK (guild_points>=0),
 ADD COLUMN boss_points numeric(40,0) NOT NULL DEFAULT 0 CHECK (boss_points>=0),
 ADD COLUMN quarters_points numeric(40,0) NOT NULL DEFAULT 0 CHECK (quarters_points>=0),
 ADD COLUMN planet_points numeric(40,0) NOT NULL DEFAULT 0 CHECK (planet_points>=0);
-- Lista uprawnień rozszerzona o „kwatera” i „boss”.
ALTER TABLE guild_members DROP CONSTRAINT guild_members_permissions_check;
ALTER TABLE guild_members ADD CONSTRAINT guild_members_permissions_check CHECK (permissions <@ ARRAY['grant','notes','upgrade','group','war','recruit','manage','teleport','kwatera','boss']::text[]);
CREATE TABLE kwatera_presence (
 character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
 guild_id uuid NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
 origin_map_id text NOT NULL,
 origin_x double precision NOT NULL,
 origin_y double precision NOT NULL
);
-- Miejsca, w których widać postać: gdzie jest, a gdy siedzi w kwaterze, także tam, skąd wyruszyła.
CREATE VIEW character_places AS
 SELECT character_id,map_id,position_x,position_y FROM character_world_location
 UNION ALL
 SELECT k.character_id,k.origin_map_id,k.origin_x,k.origin_y FROM kwatera_presence k
  JOIN character_world_location l ON l.character_id=k.character_id AND l.map_id='kwatera';
-- Wyjście z gildii (odejście, wyrzucenie, rozwiązanie) zabiera postać z kwatery tam, skąd przyszła.
CREATE FUNCTION leave_kwatera() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 UPDATE character_world_location l SET map_id=k.origin_map_id,position_x=k.origin_x,position_y=k.origin_y,encounter_zone=NULL,position_at=clock_timestamp(),updated_at=clock_timestamp()
  FROM kwatera_presence k WHERE k.character_id=OLD.character_id AND l.character_id=k.character_id AND l.map_id='kwatera';
 DELETE FROM character_travel WHERE character_id=OLD.character_id AND map_id='kwatera';
 DELETE FROM kwatera_presence WHERE character_id=OLD.character_id;
 RETURN OLD;
END $$;
CREATE TRIGGER guild_member_leaves_kwatera AFTER DELETE ON guild_members FOR EACH ROW EXECUTE FUNCTION leave_kwatera();
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 -- Poziom potwora „Członek gildii” gra podmienia na poziom walczącej postaci.
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES
 (new_id,'enemy','kwatera:mob:0','{"mode":"mob","name":"Członek gildii","level":1,"mapId":"kwatera","variant":1}'::jsonb),
 (new_id,'enemy','kwatera:boss','{"mode":"boss","name":"Strażnik kwatery","level":100,"mapId":"kwatera","exp":100000,"gold":0,"drops":[],"stats":{"strength":50000,"speed":100000,"endurance":500000,"intelligence":50000,"ki":50000,"attack":25000,"defense":30000,"hp":1000000}}'::jsonb);
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
