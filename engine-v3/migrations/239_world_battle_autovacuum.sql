-- [M48] Stan trwającej walki leży w TOAST i każde rozliczenie zostawia po sobie martwe kawałki.
-- Domyślne 20% żywych wierszy liczy też historię walk, więc sprzątanie przychodziłoby za późno.
ALTER TABLE active_world_battles SET (autovacuum_vacuum_scale_factor=0.02, toast.autovacuum_vacuum_scale_factor=0.02);
