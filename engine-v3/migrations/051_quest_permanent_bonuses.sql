-- Signed permanent quest bonuses, separate from nonnegative base attributes.
CREATE TABLE character_quest_bonuses (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 bonus_id text NOT NULL CHECK(bonus_id IN ('questDefenseBonus','questMaxHp','questAttackSpeedPct','questTechniqueDamagePct')),
 value bigint NOT NULL,
 PRIMARY KEY(character_id,bonus_id),
 CHECK(bonus_id='questMaxHp' OR value>=0)
);
