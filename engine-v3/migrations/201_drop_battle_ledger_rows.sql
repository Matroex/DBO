-- [H3] Rozliczenie walki nie zapisuje już historii złota ani punktów walki. Jednorazowe usunięcie starych wpisów:
-- salda (wallets) i sumy punktów (character_dashboard_metrics) zostają, pozostałe wpisy też.
DELETE FROM wallet_ledger WHERE reason='world_battle_reward';
DELETE FROM character_dashboard_events WHERE metric='battlePoints';
