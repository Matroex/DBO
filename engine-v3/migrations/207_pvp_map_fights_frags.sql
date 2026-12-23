-- [H7] Fragi na liście członków gildii: dzisiejsze walki jednej postaci bez czytania całej historii PvP.
CREATE INDEX pvp_map_fights_attacker_time ON pvp_map_fights(attacker_id,created_at DESC);
CREATE INDEX pvp_map_fights_defender_time ON pvp_map_fights(defender_id,created_at DESC);
