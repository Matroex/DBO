-- [L26] Sprzątacz kasuje po dniu dzienne wiersze starsze niż 30 dni; bez indeksu skanowałby obie tabele co minutę.
CREATE INDEX character_daily_activities_unclaimed_day_idx ON character_daily_activities(activity_day) WHERE claimed_mask=0;
CREATE INDEX character_hunter_quests_day_idx ON character_hunter_quests(day);
