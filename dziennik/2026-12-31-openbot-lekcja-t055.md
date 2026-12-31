# Lekcje z T-055 i T-054: interrogate przed merge, stałe w Compose, rozwiązanie gildii w trakcie rozliczenia wojny

Harness: engine-v3/tools/merge-gate.mjs, engine-v3/tools/merge-gate.test.mjs, engine-v3/tools/harness.test.mjs, docs/agents/orchestration.md, engine-v3/test/guild-war-settle-fight-db.integration.mjs
Nauka: PR harnessu scala się tylko z linią `interrogate:` w ocenie, a zmienna wpisana w Compose na sztywno nie może zależeć od `.env`.

Zrobione: PR #191 scalono po ocenie bez `interrogate`; `merge-gate.mjs` teraz tego odmawia. Skrypt widzi tylko zapis w komentarzu, nie sam przebieg. Test Compose odrzuca `${...}` w wartościach stałych. Poprawione dwa mylące komentarze (adres publiczny lokalnie, zakres `DBO_DB_POOL`).

T-054: test przechodził na rozliczeniu wojny bez `SAVEPOINT`/`NOWAIT`. Dołożony przypadek z rozwiązaniem gildii przez samotnego lidera pada na takim mutancie z `40P01`.

Zostało: walidacja `DBO_PUBLIC_URL` (same spacje) i ujemnego `DBO_DB_POOL` to kod gry, poza tym PR.
