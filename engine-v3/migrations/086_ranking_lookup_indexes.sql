-- Index the two historical victory categories without indexing losses or combat logs.
CREATE INDEX battle_records_victory_ranking_idx ON battle_records(mode,character_id) WHERE outcome='win' AND mode IN ('boss','pvp');
-- Support the public ranking and arena selection counters.
CREATE INDEX dashboard_metric_ranking_idx ON character_dashboard_metrics(metric,value DESC,character_id);
-- Support detection of inconsistent duplicate fame settlement.
CREATE INDEX dashboard_fame_operation_idx ON character_dashboard_events(operation_id) WHERE metric='fame';
