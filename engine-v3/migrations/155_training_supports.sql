-- Wsparcie treningu przez członków gildii: każdy raz na dany trening; pct to jego siła w chwili wsparcia.
CREATE TABLE training_supports (
 job_id uuid NOT NULL REFERENCES training_jobs(id) ON DELETE CASCADE,
 supporter_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 supporter_name text NOT NULL,
 pct numeric(6,2) NOT NULL CHECK (pct>0),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY (job_id,supporter_id)
);
