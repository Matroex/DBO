-- Pin the rules and item catalog of each activity day.
CREATE TABLE daily_activity_day_rules (
 activity_day date PRIMARY KEY,
 revision_id uuid NOT NULL REFERENCES content_revisions(id),
 rules jsonb NOT NULL CHECK(jsonb_typeof(rules)='object')
);
ALTER TABLE character_daily_activities ADD COLUMN reward_revision_id uuid REFERENCES content_revisions(id);
ALTER TABLE character_daily_activities ADD COLUMN rules jsonb NOT NULL DEFAULT '{"tasks":[{"id":0,"title":"Pokonaj 10 mobów","goals":{"kills":10},"reward":{"coins":1,"items":[{"itemId":"smith-symbol","quantity":1}]}},{"id":1,"title":"Wykonaj zadanie","goals":{"quests":1},"reward":{"coins":1,"items":[{"itemId":"smith-symbol","quantity":1}]}},{"id":2,"title":"Wyzwanie wojownika","goals":{"bosses":3,"kills":15},"reward":{"coins":1,"items":[{"itemId":"smith-symbol","quantity":1}]}}],"completePoints":1,"displayTarget":30}'::jsonb CHECK(jsonb_typeof(rules)='object');
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published';
 UPDATE character_daily_activities SET reward_revision_id=old_id;
 INSERT INTO daily_activity_day_rules(activity_day,revision_id,rules)
 SELECT day,old_id,'{"tasks":[{"id":0,"title":"Pokonaj 10 mobów","goals":{"kills":10},"reward":{"coins":1,"items":[{"itemId":"smith-symbol","quantity":1}]}},{"id":1,"title":"Wykonaj zadanie","goals":{"quests":1},"reward":{"coins":1,"items":[{"itemId":"smith-symbol","quantity":1}]}},{"id":2,"title":"Wyzwanie wojownika","goals":{"bosses":3,"kills":15},"reward":{"coins":1,"items":[{"itemId":"smith-symbol","quantity":1}]}}],"completePoints":1,"displayTarget":30}'::jsonb FROM (
  SELECT DISTINCT activity_day AS day FROM character_daily_activities
  UNION SELECT (now() AT TIME ZONE 'Europe/Warsaw')::date
 ) days;
 INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES(new_id,'combat_rules','daily_activities','{"tasks":[{"id":0,"title":"Pokonaj 10 mobów","goals":{"kills":10},"reward":{"coins":1,"items":[{"itemId":"smith-symbol","quantity":1}]}},{"id":1,"title":"Wykonaj zadanie","goals":{"quests":1},"reward":{"coins":1,"items":[{"itemId":"smith-symbol","quantity":1}]}},{"id":2,"title":"Wyzwanie wojownika","goals":{"bosses":3,"kills":15},"reward":{"coins":1,"items":[{"itemId":"smith-symbol","quantity":1}]}}],"completePoints":1,"displayTarget":30}'::jsonb) ON CONFLICT DO NOTHING;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
ALTER TABLE character_daily_activities ALTER COLUMN reward_revision_id SET NOT NULL;
