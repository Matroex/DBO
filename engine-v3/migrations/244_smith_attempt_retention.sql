-- [L27] Wiek prób kowalskich dla sprzątacza (90 dni). Wiersze sprzed migracji liczą się od niej, więc nic nie znika od razu.
ALTER TABLE upgrade_attempts ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE craft_attempts ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE smith_experience_awards ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();
-- Rzecz z kowalstwa można odebrać dowolnie późno; okno ponowienia odbioru liczy się od rozstrzygnięcia.
ALTER TABLE craft_attempts ADD COLUMN resolved_at timestamptz;
CREATE INDEX upgrade_attempts_created_idx ON upgrade_attempts(created_at);
CREATE INDEX craft_attempts_done_idx ON craft_attempts((COALESCE(resolved_at,created_at))) WHERE status<>'pending';
CREATE INDEX smith_experience_awards_created_idx ON smith_experience_awards(created_at);
-- Bez statystyk nowych kolumn planista zgaduje, że jest co kasować, i skanuje całe tabele co minutę.
ANALYZE upgrade_attempts, craft_attempts, smith_experience_awards;
