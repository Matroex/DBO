-- Łowca głów: dzisiejsze zadania postaci i reguła "headhunters" z pięcioma daily questami (bez NPC i nagród).
CREATE TABLE character_hunter_quests (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 day date NOT NULL,
 quest_id text NOT NULL,
 data jsonb NOT NULL CHECK(jsonb_typeof(data)='object'),
 progress bigint NOT NULL DEFAULT 0 CHECK(progress>=0),
 accepted boolean NOT NULL DEFAULT false,
 claimed boolean NOT NULL DEFAULT false,
 PRIMARY KEY(character_id,day,quest_id)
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
 VALUES (new_id,'combat_rules','headhunters','{"hunters":[],"quests":[{"id":"lowca-nagrod","button":"Łowca nagród: Pokonaj {x} potworów","type":"kills","count":20,"story":"Te potwory dają się we znaki okolicy. Zrób z nimi porządek.","pool":[],"rewards":[]},{"id":"lowca-przygod","button":"Łowca przygód: Pokonaj bossa","type":"boss","count":1,"story":"Słyszałem, że pewien boss znów się panoszy. Pokonaj go.","pool":[],"rewards":[]},{"id":"poszukiwacz","button":"Poszukiwacz: Oddaj {x} rzeczy","type":"deliver","count":1,"story":"Potrzebuję kilku rzeczy. Przynieś mi je.","pool":[{"itemId":"dragon-ball-dust","quantity":10}],"rewards":[]},{"id":"mistrz-treningu","button":"Mistrz treningu: Trenuj {x} godzin","type":"training","count":6,"story":"Siła sama nie przyjdzie. Trenuj!","pool":[],"rewards":[]},{"id":"lowca-glow","button":"Łowca głów: Wygraj {x} pojedynków PvP","type":"pvp","count":10,"story":"Pokaż, że jesteś lepszy od innych wojowników.","pool":[],"rewards":[]}]}') ON CONFLICT DO NOTHING;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
