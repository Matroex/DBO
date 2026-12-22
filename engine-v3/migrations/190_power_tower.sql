-- Wieża Mocy (task [38]). Numery 187-189 zajmują równoległe gałęzie (łowienie, znaki, bossowie).
CREATE TABLE character_power_tower (
 character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
 floor integer NOT NULL DEFAULT 0 CHECK(floor>=0),
 best_floor integer NOT NULL DEFAULT 0 CHECK(best_floor>=0),
 zenkai_strength numeric NOT NULL DEFAULT 0,
 zenkai_speed numeric NOT NULL DEFAULT 0,
 zenkai_endurance numeric NOT NULL DEFAULT 0,
 zenkai_intelligence numeric NOT NULL DEFAULT 0,
 zenkai_ki numeric NOT NULL DEFAULT 0,
 -- Piętra, za które nagroda została już odebrana (zostaje po resecie).
 claimed_floors integer[] NOT NULL DEFAULT '{}'
);

DO $$
DECLARE old_id uuid; new_id uuid; rules jsonb;
BEGIN
 rules:='{"groups":10,"groupsEveryFloors":10,"mobsPerGroup":3,"mob":{"strength":5,"speed":5,"endurance":5,"intelligence":5,"ki":5,"attack":5,"defense":5,"hp":500},"boss":{"strength":20,"speed":20,"endurance":20,"intelligence":20,"ki":20,"attack":20,"defense":20,"hp":2000},"floorGrowthPct":1,"groupGrowthPct":1.1,"bossHealPct":20,"bossHealSeconds":20,"bossHiddenDropBonusPct":50,"resetZeni":100,"zenkaiPerLevel":2,"techniques":[{"fromFloor":1,"everySeconds":30,"attacks":[{"id":"fala_uderzeniowa","level":1,"powerPct":200}]},{"fromFloor":501,"everySeconds":15,"attacks":[{"id":"fala_uderzeniowa","level":1,"powerPct":200}]},{"fromFloor":1001,"everySeconds":20,"attacks":[{"id":"fala_uderzeniowa","level":5,"powerPct":300}]},{"fromFloor":1501,"everySeconds":10,"attacks":[{"id":"fala_uderzeniowa","level":5,"powerPct":300},{"id":"dzialo_ki","level":1,"powerPct":300}]}],"drops":[],"rewards":[]}'::jsonb;
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES(new_id,'combat_rules','power_tower',rules) ON CONFLICT DO NOTHING;
 -- Także otwarte szkice, żeby ich publikacja nie usunęła zasad wieży.
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT id,'combat_rules','power_tower',rules FROM content_revisions WHERE status='draft' ON CONFLICT DO NOTHING;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
