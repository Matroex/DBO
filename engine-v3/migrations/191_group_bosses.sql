-- Grupowi (światowi) World Bossy [36b]. Numery 187, 188 i 190 zajmują równoległe gałęzie (łowienie, znaki, Wieża Mocy).
CREATE TABLE group_boss_state (
 boss_id text PRIMARY KEY,
 cycle bigint NOT NULL DEFAULT 0,
 map_id text,
 x integer,
 y integer,
 hp double precision NOT NULL DEFAULT 0,
 max_hp double precision NOT NULL DEFAULT 0,
 leaves_at bigint NOT NULL DEFAULT 0,
 available_at bigint NOT NULL DEFAULT 0,
 next_round_at bigint NOT NULL DEFAULT 0,
 -- Boss z chwili pojawienia się: publikacja nie zmienia trwającej walki.
 spec jsonb
);
CREATE TABLE group_boss_damage (
 boss_id text NOT NULL REFERENCES group_boss_state(boss_id) ON DELETE CASCADE,
 cycle bigint NOT NULL,
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 damage double precision NOT NULL DEFAULT 0 CHECK(damage>=0),
 down boolean NOT NULL DEFAULT false,
 next_wave_at bigint NOT NULL DEFAULT 0,
 PRIMARY KEY (boss_id,cycle,character_id)
);
-- Bez odwołania do stanu: nagroda zostaje także po usunięciu bossa w kreatorze.
CREATE TABLE group_boss_rewards (
 boss_id text NOT NULL,
 cycle bigint NOT NULL,
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 boss_name text NOT NULL,
 revision_id uuid NOT NULL REFERENCES content_revisions(id),
 items jsonb NOT NULL,
 damage_pct double precision NOT NULL,
 claimed_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (boss_id,cycle,character_id)
);
CREATE INDEX group_boss_rewards_open ON group_boss_rewards(character_id) WHERE claimed_at IS NULL;

-- Jedyne miejsce, w którym zajęcie postaci kończy udział w walce z grupowym bossem.
-- Walka (moby, bossowie, Wieża Mocy), trening, podróż i łowienie (funkcja z gałęzi [34], jeśli jest).
CREATE FUNCTION group_boss_busy(hero uuid) RETURNS boolean LANGUAGE plpgsql VOLATILE AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM active_world_battles WHERE character_id=hero AND status='running')
  OR EXISTS(SELECT 1 FROM training_jobs WHERE character_id=hero AND status='active')
  OR EXISTS(SELECT 1 FROM character_travel WHERE character_id=hero AND arrives_at>clock_timestamp()) THEN RETURN true; END IF;
 IF to_regprocedure('fishing_active(uuid)') IS NOT NULL THEN RETURN fishing_active(hero); END IF;
 RETURN false;
END $$;

DO $$
DECLARE old_id uuid; new_id uuid; rules jsonb:='{"bosses":[]}';
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES(new_id,'combat_rules','group_bosses',rules) ON CONFLICT DO NOTHING;
 -- Także otwarte szkice, żeby ich publikacja nie usunęła ustawień.
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT id,'combat_rules','group_bosses',rules FROM content_revisions WHERE status='draft' ON CONFLICT DO NOTHING;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
