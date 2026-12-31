# Lekcje z T-055: interrogate przed merge PR-a harnessu i stałe wartości w Compose

Harness: engine-v3/tools/merge-gate.mjs, engine-v3/tools/merge-gate.test.mjs, engine-v3/tools/harness.test.mjs, docs/agents/orchestration.md
Nauka: PR harnessu scala się tylko z linią `interrogate:` w ocenie, a zmienna wpisana w Compose na sztywno nie może zależeć od `.env`.

Zrobione: PR #191 scalono po ocenie bez `interrogate`; `merge-gate.mjs` teraz tego odmawia. Skrypt widzi tylko zapis w komentarzu, nie sam przebieg. Test Compose odrzuca `${...}` w wartościach stałych. Poprawione dwa mylące komentarze (adres publiczny lokalnie, zakres `DBO_DB_POOL`).

Zostało: walidacja `DBO_PUBLIC_URL` (same spacje) i ujemnego `DBO_DB_POOL` to kod gry, poza tym PR.
