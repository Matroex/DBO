-- Server-owned cumulative dashboard counters. Award producers must write in their
-- existing transaction; never accept arbitrary counter changes from player requests.
CREATE TABLE character_dashboard_metrics (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 metric text NOT NULL CHECK(metric IN ('battlePoints','fame','tournaments','dragonBalls','medals','achievements')),
 value numeric(40,0) NOT NULL CHECK(value>=0),
 PRIMARY KEY(character_id,metric)
);
CREATE TABLE character_dashboard_events (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 metric text NOT NULL CHECK(metric IN ('battlePoints','fame','tournaments','dragonBalls','medals','achievements')),
 operation_id uuid NOT NULL,
 delta numeric(40,0) NOT NULL CHECK(delta<>0),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(character_id,metric,operation_id)
);
