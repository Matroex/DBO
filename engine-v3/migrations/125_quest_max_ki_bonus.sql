-- Allow a quest reward that permanently raises the KI pool.
ALTER TABLE character_quest_bonuses
 DROP CONSTRAINT character_quest_bonuses_bonus_id_check,
 ADD CONSTRAINT character_quest_bonuses_bonus_id_check CHECK(bonus_id IN ('questDefenseBonus','questMaxHp','questAttackSpeedPct','questTechniqueDamagePct','questMaxKi'));
