-- [T-008] Odrodzenie: stan postaci, historia, liczniki celów i ustawienia (domyślnie wyłączone).
CREATE TABLE character_rebirth (
 character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
 count integer NOT NULL CHECK(count>0),
 points integer NOT NULL CHECK(points>=0),
 bonuses jsonb NOT NULL CHECK(jsonb_typeof(bonuses)='object'),
 baselines jsonb NOT NULL CHECK(jsonb_typeof(baselines)='object'),
 -- Drzewko: ścieżka wybrana na zawsze, liczba kupionych węzłów (po kolei) i wydane na nie punkty.
 tree_path text CHECK(tree_path IN ('intelligence','ki','strength','speed','endurance')),
 tree_nodes integer NOT NULL DEFAULT 0 CHECK(tree_nodes BETWEEN 0 AND 16),
 tree_spent integer NOT NULL DEFAULT 0 CHECK(tree_spent>=0 AND tree_spent<=points)
);
-- Klucz (postać, numer) nie pozwala zapisać tego samego odrodzenia dwa razy.
CREATE TABLE character_rebirths (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 number integer NOT NULL CHECK(number>0),
 level integer NOT NULL,
 removal_pct double precision NOT NULL,
 categories jsonb NOT NULL,
 stats_before jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(character_id,number)
);
CREATE TABLE character_rebirth_counters (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 metric text NOT NULL CHECK(metric IN ('crafted','worldBosses','plus9','miniBalls','frags','fish','towerFloors')),
 value bigint NOT NULL CHECK(value>=0),
 PRIMARY KEY(character_id,metric)
);
-- Każda sztuka liczy się do „Przedmiotów na +9” raz, także po spadku i ponownym ulepszeniu.
CREATE TABLE character_rebirth_plus9 (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 item_id uuid NOT NULL,
 PRIMARY KEY(character_id,item_id)
);
CREATE FUNCTION add_rebirth_counter(who uuid, what text, amount bigint) RETURNS void LANGUAGE sql AS $$
 INSERT INTO character_rebirth_counters(character_id,metric,value) VALUES(who,what,amount)
 ON CONFLICT(character_id,metric) DO UPDATE SET value=character_rebirth_counters.value+EXCLUDED.value
$$;
CREATE FUNCTION count_rebirth_frag() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM add_rebirth_counter(CASE WHEN NEW.outcome='win' THEN NEW.attacker_id ELSE NEW.defender_id END,'frags',1);
 RETURN NULL;
END $$;
CREATE TRIGGER rebirth_frag AFTER INSERT ON pvp_map_fights FOR EACH ROW WHEN (NEW.war_id IS NOT NULL AND NEW.outcome IN ('win','loss')) EXECUTE FUNCTION count_rebirth_frag();
CREATE FUNCTION count_rebirth_plus9() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO character_rebirth_plus9(character_id,item_id) VALUES(NEW.character_id,NEW.id) ON CONFLICT DO NOTHING;
 IF FOUND THEN PERFORM add_rebirth_counter(NEW.character_id,'plus9',1); END IF;
 RETURN NULL;
END $$;
CREATE TRIGGER rebirth_plus9 AFTER UPDATE OF upgrade_level ON inventory_items FOR EACH ROW WHEN (OLD.upgrade_level<9 AND NEW.upgrade_level>=9 AND NEW.definition_id<>'wedka' AND NEW.definition_id NOT LIKE 'energia-ki-%') EXECUTE FUNCTION count_rebirth_plus9();
CREATE FUNCTION count_rebirth_craft() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM add_rebirth_counter(NEW.character_id,'crafted',1);
 RETURN NULL;
END $$;
CREATE TRIGGER rebirth_craft AFTER UPDATE OF status ON craft_attempts FOR EACH ROW WHEN (OLD.status='pending' AND NEW.status='claimed') EXECUTE FUNCTION count_rebirth_craft();
CREATE FUNCTION count_rebirth_floor() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM add_rebirth_counter(NEW.character_id,'towerFloors',NEW.floor-OLD.floor);
 RETURN NULL;
END $$;
CREATE TRIGGER rebirth_floor AFTER UPDATE OF floor ON character_power_tower FOR EACH ROW WHEN (NEW.floor>OLD.floor) EXECUTE FUNCTION count_rebirth_floor();

-- Dorobek sprzed wdrożenia, który gra pamięta.
INSERT INTO character_rebirth_counters(character_id,metric,value)
 SELECT CASE WHEN outcome='win' THEN attacker_id ELSE defender_id END,'frags',count(*) FROM pvp_map_fights WHERE war_id IS NOT NULL AND outcome IN ('win','loss') GROUP BY 1
 UNION ALL SELECT character_id,'crafted',count(*) FROM craft_attempts WHERE status='claimed' GROUP BY 1
 UNION ALL SELECT character_id,'towerFloors',best_floor FROM character_power_tower WHERE best_floor>0;
INSERT INTO character_rebirth_plus9(character_id,item_id) SELECT character_id,id FROM inventory_items WHERE upgrade_level>=9 AND definition_id<>'wedka' AND definition_id NOT LIKE 'energia-ki-%';
INSERT INTO character_rebirth_counters(character_id,metric,value) SELECT character_id,'plus9',count(*) FROM character_rebirth_plus9 GROUP BY 1;

DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 -- Także otwarte szkice, żeby ich publikacja nie usunęła ustawień.
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT id,'combat_rules','rebirth','{"enabled":false,"firstWall":200,"wallStep":200,"maxRebirths":10,"expPenalty":[{"over":1,"pct":14},{"over":10,"pct":80},{"over":20,"pct":96},{"over":30,"pct":99.2}],"pressureEveryLevels":20,"pressurePct":10,"pressureMaxPct":90,"removalMaxPct":99,"removalMinPct":75,"expBonusPct":50,"pointsPerCategory":10,"categoryBaseBonusPct":0.1,"secondGoalMultiplier":4,"nextGoalMultiplier":3,"techniqueLevel4":600,"techniqueLevel5":800,"categories":{"trainings":{"goal":30,"weight":1,"maxBonusPct":5},"mobs":{"goal":50000,"weight":1,"maxBonusPct":5},"pvmPoints":{"goal":50000,"weight":1,"maxBonusPct":5},"overLevel":{"goal":10,"weight":1,"maxBonusPct":5},"power":{"goal":1000000,"weight":1,"maxBonusPct":5},"pvpWins":{"goal":200,"weight":1,"maxBonusPct":5},"fame":{"goal":2000,"weight":1,"maxBonusPct":5},"crafted":{"goal":100,"weight":1,"maxBonusPct":5},"worldBosses":{"goal":30,"weight":1,"maxBonusPct":5},"plus9":{"goal":20,"weight":1,"maxBonusPct":5},"loot":{"goal":5000,"weight":1,"maxBonusPct":5},"miniBalls":{"goal":100,"weight":1,"maxBonusPct":5},"orbLevel":{"goal":20,"weight":1,"maxBonusPct":5},"orbPower":{"goal":300,"weight":1,"maxBonusPct":5},"spirit":{"goal":10,"weight":1,"maxBonusPct":5},"frags":{"goal":100,"weight":1,"maxBonusPct":5},"fish":{"goal":500,"weight":1,"maxBonusPct":5},"towerFloors":{"goal":50,"weight":1,"maxBonusPct":5}},"tree":{"resetZeni":0,"paths":{"intelligence":[{"name":"Iskra Zenkai","description":"Szansa na Zenkai Power po walce PvM.","effect":"zenkaiPvm","value":0,"cost":0},{"name":"Bystry Umysł","description":"","effect":"","value":0,"cost":0},{"name":"Szybka Nauka","description":"","effect":"","value":0,"cost":0},{"name":"Nos Łowcy","description":"","effect":"","value":0,"cost":0},{"name":"Smykałka Kupca","description":"","effect":"","value":0,"cost":0},{"name":"Skupienie","description":"","effect":"","value":0,"cost":0},{"name":"Oświecenie","description":"","effect":"","value":0,"cost":0},{"name":"Oszczędny Kowal","description":"","effect":"","value":0,"cost":0},{"name":"Pewna Ręka","description":"","effect":"","value":0,"cost":0},{"name":"Mądrość Walki","description":"","effect":"","value":0,"cost":0},{"name":"Geniusz","description":"","effect":"","value":0,"cost":0},{"name":"Kryształowy Wzrok","description":"","effect":"","value":0,"cost":0},{"name":"Skarbnik","description":"","effect":"","value":0,"cost":0},{"name":"Mistrz Rzemiosła","description":"","effect":"","value":0,"cost":0},{"name":"Wielka Wiedza","description":"","effect":"","value":0,"cost":0},{"name":"Mędrzec","description":"","effect":"","value":0,"cost":0}],"ki":[{"name":"Iskra Zenkai","description":"Szansa na Zenkai Power po walce PvM.","effect":"zenkaiPvm","value":0,"cost":0},{"name":"Pamięć KI","description":"","effect":"","value":0,"cost":0},{"name":"Dyscyplina KI","description":"","effect":"","value":0,"cost":0},{"name":"Porażenie KI","description":"","effect":"","value":0,"cost":0},{"name":"Naładowany Cios","description":"","effect":"","value":0,"cost":0},{"name":"Obieg Energii","description":"","effect":"","value":0,"cost":0},{"name":"Przebijający Promień","description":"","effect":"","value":0,"cost":0},{"name":"Pancerz Aury","description":"","effect":"","value":0,"cost":0},{"name":"Mącenie Umysłu","description":"","effect":"","value":0,"cost":0},{"name":"Wyssanie KI","description":"","effect":"","value":0,"cost":0},{"name":"Głęboka Medytacja","description":"","effect":"","value":0,"cost":0},{"name":"Przytłaczająca Aura","description":"","effect":"","value":0,"cost":0},{"name":"Dezintegracja","description":"","effect":"","value":0,"cost":0},{"name":"Przebudzenie Mocy","description":"","effect":"","value":0,"cost":0},{"name":"Dominacja KI","description":"","effect":"","value":0,"cost":0},{"name":"Przeładowanie KI","description":"","effect":"","value":0,"cost":0}],"strength":[{"name":"Iskra Zenkai","description":"Szansa na Zenkai Power po walce PvM.","effect":"zenkaiPvm","value":0,"cost":0},{"name":"Twarde Pięści","description":"","effect":"","value":0,"cost":0},{"name":"Mocny Zamach","description":"","effect":"","value":0,"cost":0},{"name":"Miażdżący Cios","description":"","effect":"","value":0,"cost":0},{"name":"Łamacz Pancerzy","description":"","effect":"","value":0,"cost":0},{"name":"Żelazne Mięśnie","description":"","effect":"","value":0,"cost":0},{"name":"Pogromca Bossów","description":"","effect":"","value":0,"cost":0},{"name":"Furia Wojownika","description":"","effect":"","value":0,"cost":0},{"name":"Cios w Punkt","description":"","effect":"","value":0,"cost":0},{"name":"Rozbicie Gardy","description":"","effect":"","value":0,"cost":0},{"name":"Siła Olbrzyma","description":"","effect":"","value":0,"cost":0},{"name":"Duch Areny","description":"","effect":"","value":0,"cost":0},{"name":"Dziki Gniew","description":"","effect":"","value":0,"cost":0},{"name":"Łowca Tytanów","description":"","effect":"","value":0,"cost":0},{"name":"Niszczycielski Szał","description":"","effect":"","value":0,"cost":0},{"name":"Tytan","description":"","effect":"","value":0,"cost":0}],"speed":[{"name":"Iskra Zenkai","description":"Szansa na Zenkai Power po walce PvM.","effect":"zenkaiPvm","value":0,"cost":0},{"name":"Lekki Krok","description":"","effect":"","value":0,"cost":0},{"name":"Zwinne Ręce","description":"","effect":"","value":0,"cost":0},{"name":"Szybki Atak","description":"","effect":"","value":0,"cost":0},{"name":"Celne Oko","description":"","effect":"","value":0,"cost":0},{"name":"Wiatr w Nogach","description":"","effect":"","value":0,"cost":0},{"name":"Sokoli Wzrok","description":"","effect":"","value":0,"cost":0},{"name":"Rytm Treningu","description":"","effect":"","value":0,"cost":0},{"name":"Ostre Cięcie","description":"","effect":"","value":0,"cost":0},{"name":"Seria Ciosów","description":"","effect":"","value":0,"cost":0},{"name":"Pęd Komety","description":"","effect":"","value":0,"cost":0},{"name":"Taniec na Arenie","description":"","effect":"","value":0,"cost":0},{"name":"Instynkt","description":"","effect":"","value":0,"cost":0},{"name":"Fart Łowcy","description":"","effect":"","value":0,"cost":0},{"name":"Nieuchwytny","description":"","effect":"","value":0,"cost":0},{"name":"Błysk","description":"","effect":"","value":0,"cost":0}],"endurance":[{"name":"Iskra Zenkai","description":"Szansa na Zenkai Power po walce PvM.","effect":"zenkaiPvm","value":0,"cost":0},{"name":"Twarda Skóra","description":"","effect":"","value":0,"cost":0},{"name":"Wielkie Serce","description":"","effect":"","value":0,"cost":0},{"name":"Tarcza Łowcy","description":"","effect":"","value":0,"cost":0},{"name":"Mocna Garda","description":"","effect":"","value":0,"cost":0},{"name":"Kamienne Ciało","description":"","effect":"","value":0,"cost":0},{"name":"Zapora","description":"","effect":"","value":0,"cost":0},{"name":"Niezłomne Zdrowie","description":"","effect":"","value":0,"cost":0},{"name":"Chłodna Głowa","description":"","effect":"","value":0,"cost":0},{"name":"Skorupa","description":"","effect":"","value":0,"cost":0},{"name":"Niewzruszona Góra","description":"","effect":"","value":0,"cost":0},{"name":"Bastion Areny","description":"","effect":"","value":0,"cost":0},{"name":"Drugi Oddech","description":"","effect":"","value":0,"cost":0},{"name":"Obrońca","description":"","effect":"","value":0,"cost":0},{"name":"Żelazna Twierdza","description":"","effect":"","value":0,"cost":0},{"name":"Mur","description":"","effect":"","value":0,"cost":0}]}}}'::jsonb
  FROM content_revisions WHERE id=new_id OR status='draft' AND id<>new_id ON CONFLICT DO NOTHING;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
