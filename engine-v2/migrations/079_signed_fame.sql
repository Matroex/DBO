-- Legacy fame may be negative; all other dashboard counters remain nonnegative.
ALTER TABLE character_dashboard_metrics DROP CONSTRAINT character_dashboard_metrics_value_check;
ALTER TABLE character_dashboard_metrics ADD CONSTRAINT dashboard_metric_value_range CHECK(metric='fame' OR value>=0);
