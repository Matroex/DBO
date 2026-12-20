# Skill weryfikacyjny `verify-dbo-engine`

Źródło wymagań: zlecenie sesji-orkiestratora (pełni rolę grillowania; decyzje poniżej są z niego, nie zgadywane).

## Cel

Każda przyszła sesja agenta potrafi postawić grę z `engine-v3/` lokalnie i przeklikać feature w prawdziwej przeglądarce jak gracz, z dowodami.

## Zakres

- `.claude/skills/verify-dbo-engine/SKILL.md` w kształcie `/pstack:create-verification-skill`: Launch, Doctor, Drive, Evidence, Cleanup, Helpers, Gotchas.
- `features/README.md` + pliki feature'ów: rejestracja/logowanie, tworzenie postaci, wejście do gry (`/play`), ekwipunek (mechanizm rozgrywki), panel GM.
- Skrypty pomocnicze (bash): `env.sh`, `launch.sh`, `serve.sh`, `doctor.sh`, `cleanup.sh`.
- Root `.gitignore`: `/evidence/` (dowody przeżywają cleanup i nie trafiają do gita).

## Decyzje

- Postgres z `engine-v3/compose.yaml`, zawsze z projektem `-p dbo-verify`; port 127.0.0.1:55432 (zamiast stałego 5432 z pliku, bo ten bywa zajęty przez inne kontenery użytkownika).
- Serwer na hoście (`node src/server.mjs`), port 3100, `DBO_WORLD_RUNTIME=staging`, `DBO_WORLD_LAB=1` (jak profil `staging` w compose i `test/staging-smoke.mjs`).
- Gotowość: `/api/v1/ready` = 200 i `/api/v1/runtime` z `databaseReady: true`, `mode: "lab"`.
- Rola GM przez `tools/grant-gm.mjs` na lokalnej bazie.
- Cleanup zatrzymuje tylko serwer zweryfikowany po porcie i znaczniku w linii poleceń oraz projekt compose `dbo-verify` (`down -v`). Nigdy po nazwie procesu.

## Poza zakresem

Zmiany w kodzie gry, testy automatyczne w CI, rola `admin` (Kreator zawartości `/creator`; `tools/grant-admin.mjs` istnieje, ale ten skill go nie sprawdza).

## Taski

- T1 Skrypty launch/serve/doctor/cleanup + `.gitignore` dla dowodów.
- T2 `SKILL.md` (Launch, Doctor, Drive, Evidence, Cleanup, Helpers, Gotchas).
- T3 Mapa feature'ów (README + 5 plików) z selektorami zebranymi z działającej gry.
- T4 Dowód: przebieg skilla od zera do cleanupu (zależy od T1–T3).

## Kryteria akceptacji

1. Skill przeprowadzony raz od zera: launch → doctor → przeklikanie feature'u → dowody → cleanup → dowody nadal istnieją.
2. Niezależny review bez otwartych problemów blokujących.
3. Jeden PR do `Enginev3`.
