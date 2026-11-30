-- The local-calendar day is evaluated on the server, not on a player's device.
CREATE TABLE character_daily_activities (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 activity_day date NOT NULL,
 kills numeric(40,0) NOT NULL DEFAULT 0 CHECK(kills>=0),
 bosses numeric(40,0) NOT NULL DEFAULT 0 CHECK(bosses>=0),
 quests numeric(40,0) NOT NULL DEFAULT 0 CHECK(quests>=0),
 claimed_mask smallint NOT NULL DEFAULT 0 CHECK(claimed_mask BETWEEN 0 AND 7),
 PRIMARY KEY(character_id,activity_day)
);
CREATE TABLE character_daily_activity_totals (
 character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
 points numeric(40,0) NOT NULL DEFAULT 0 CHECK(points>=0)
);
