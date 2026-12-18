-- Etap 1 podboju planet: prawo „Teleportacja”, tryb gotowości członków, zapamiętane miejsce skąd wysłano postać oraz obiekt gildyjny Kapsuła teleportacyjna.
DO $$
DECLARE constraint_name text;
BEGIN
 FOR constraint_name IN SELECT conname FROM pg_constraint WHERE conrelid='guild_members'::regclass AND contype='c' AND pg_get_constraintdef(oid) LIKE '%permissions%' LOOP
  EXECUTE format('ALTER TABLE guild_members DROP CONSTRAINT %I',constraint_name);
 END LOOP;
END $$;
ALTER TABLE guild_members ADD CONSTRAINT guild_members_permissions_check CHECK (permissions <@ ARRAY['grant','notes','upgrade','group','war','recruit','manage','teleport']::text[]);

-- Gracz sam włącza gotowość; ważna jest tylko, jeśli włączono ją po ostatnim wspólnym resecie (co drugi dzień o 20:00).
CREATE TABLE guild_teleport_ready(
 character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
 activated_at timestamptz NOT NULL DEFAULT now()
);

-- Kto stoi na której planecie, kto go tam wysłał i skąd ma wrócić.
CREATE TABLE planet_presence(
 character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
 planet_id text NOT NULL CHECK(length(planet_id) BETWEEN 1 AND 64),
 guild_id uuid NOT NULL,
 origin_map_id text NOT NULL CHECK(length(origin_map_id) BETWEEN 1 AND 128),
 origin_x double precision NOT NULL,
 origin_y double precision NOT NULL,
 sent_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX planet_presence_planet_idx ON planet_presence(planet_id);
CREATE INDEX planet_presence_guild_idx ON planet_presence(guild_id);

-- Nowy obiekt gildyjny w opublikowanych zasadach gildii (koszt jak u innych obiektów, każdy poziom to +1 członek w kapsule).
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 UPDATE content_definitions SET data=jsonb_set(data,'{buildings,capsule}','{"cost":20,"maxLevel":50,"bonus":1}'::jsonb)
  WHERE revision_id=new_id AND kind='combat_rules' AND definition_id='guild_rules' AND NOT (data->'buildings') ? 'capsule';
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
