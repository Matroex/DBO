# DBO

Główna sesja nie implementuje; każdy task to osobna sesja w tle, każde review to nowy agent w tle, merge tylko do `Enginev3`: [orkiestracja](docs/agents/orchestration.md).

## Komendy (w `engine-v3/`)

- Instalacja: `npm ci`
- Lint, typy, build i testy: `npm test`
- Sam lint: `npm run lint`. Same typy: `npm run typecheck`
- Wybrane testy bazy na jednorazowym PostgreSQL (wymaga Dockera): `npm run test:db -- test/<nazwa>.integration.mjs`. Dodany lub zmieniony test bazy uruchom przed oddaniem. Tak nie uruchomisz `legacy-import`, `starter-journey`, `online-process` ani `backup-restore`: potrzebują baz o własnych nazwach i działają tylko w CI.
- Testy bazy i przeglądarki uruchamia CI na pull requeście (`.github/workflows/engine-v3-db.yml`).
- Działanie w przeglądarce: skill `verify-dbo-engine`.

Gałęzie robocze wychodzą z `Enginev3` i tam idą pull requesty (GitHub, `gh`).

## Reguły i co je wymusza

| Reguła | Wymusza |
|---|---|
| Poprawna składnia `.mjs` i `.js` | `npm run check:syntax` (w `npm test`) |
| Bez nowych błędów lintu, w tym w `src/` niezaczekanych zapytań `.query()` i promise'ów ze znanym typem (wywołań na `any` reguła nie widzi) | `npm run lint`; stary dług w `eslint-suppressions.json` |
| Bez nowych błędów typów w `src/` | `npm run typecheck`; stary dług w `typecheck-baseline.json` |
| Każdy test bazy jest na liście w CI | `tools/harness.test.mjs` |
| Formularz kreatora z własnym „Zapisz” jest na wspólnej liście `public/creator-sections.mjs` („Zapisz wszystko”, Ctrl+S, „Opublikuj”, ostrzeżenie przy zamknięciu) | `engine-v3/test/creator-sections.test.mjs` (w `npm test`) |
| Test woła kod, a nie dopasowuje tekstu modułu z `src/` lub `public/` | `npm run lint` (`no-restricted-syntax`); stare w `eslint-suppressions.json` |
| Test w przeglądarce otwiera kartę przez `isolatedPage()`: inaczej żądanie wisi po zniknięciu ostatniej trasy (`{times:1}`, `unroute`) | `npm run lint` (`no-restricted-syntax`), `engine-v3/test/browser-page.test.mjs` |
| Istniejących migracji nie zmieniasz, nie usuwasz ani nie przenosisz, dodajesz nowe z numerem wyższym niż w bazie | krok w `.github/workflows/engine-v3.yml` (na pull requeście) |
| Względne linki w plikach `.md` prowadzą do istniejących plików | `tools/links.test.mjs` (w `npm test`; bez `DZIENNIK.md` i `archiwum/`) |
| PR z kodem ma wpis w `dziennik/` (niżej); `DZIENNIK.md` jest zamknięty | `tools/harness-gate.mjs` (`.github/workflows/harness.yml`) |
| Numery migracji i ADR się nie powtarzają | `tools/harness.test.mjs` |
| CI publikuje porty produkcyjnego proxy tylko na `127.0.0.1` (runnery GitHuba trzymają `127.0.0.2:443`) | `tools/harness.test.mjs` |
| Skrypty `.mjs` w `.claude/skills/` mają poprawną składnię i importują istniejące eksporty (lintu tam nie ma) | `tools/harness.test.mjs` |
| `AGENTS.md` ma najwyżej 8000 znaków | `tools/harness.test.mjs` |
| Zabezpieczenie (blokada, `freeze`, odrzucenie spóźnionej odpowiedzi) ma test, który pada po jego usunięciu; sprawdź to, usuwając je | brak, pilnuje review |
| Testy bazy w CI dzielą bazę: test nie zakłada pustych tabel i nie zostawia danych, które zmieniają wynik innych (np. progów medali); test publikujący treść dostaje osobny krok albo bazę | brak, pilnuje review |
| Po review nie powtarzasz testów ręcznych, które przeszły, chyba że zmiana ich dotyka; testujesz nowe i niesprawdzone. CI leci w całości | brak, decyzja użytkownika |
| Merge dopiero gdy `gh pr checks` pokazuje wszystkie przebiegi zakończone i zielone, także testy bazy | brak, pilnuje orkiestrator |

Nie dopisuj wyjątków ani nie podnoś zapisanego długu, żeby przejść bramkę. Po naprawie starych błędów zmniejsz zapis: `npm run lint -- --prune-suppressions`, `npm run typecheck -- --update`. Przy przeniesieniu lub podziale pliku jego dług przechodzi razem z kodem, o ile suma nie rośnie.

## Harness rośnie z każdą zmianą

Harness to ten plik, `docs/adr/`, `GLOSSARY.md` i bramki. Aktualizuje go każdy feature, fix, decyzja i wybór podejścia, a także każda lekcja z błędu (czerwone CI, ustalenie review, poprawka użytkownika), już za pierwszym razem. Wybierz najwyższy poziom, który działa:

1. Usuń przyczynę: architektura, typ, lint, test, skrypt. Sprawdź, że nowa bramka pada na tym błędzie, i dopisz ją do tabeli.
2. Decyzja albo wybór podejścia, którego kod sam nie tłumaczy: ADR w `docs/adr/`.
3. Tekst w tym pliku dopiero na końcu.

Poprawka strukturalna zastępuje instrukcję: usuń zdanie, które bramka już wymusza.

PR z kodem dodaje jeden plik `dziennik/RRRR-MM-DD-<gałąź>.md`:

```
# [nr] Tytuł
Harness: engine-v3/test/x.test.mjs, docs/adr/0002-nazwa.md
Nauka: czego następny agent już nie zepsuje albo co postanowiono.
Zrobione, sprawdzone, co zostało.
```

`Harness:` to pliki harnessu zmienione w tym PR (dozwolone wymienia `engine-v3/tools/harness-gate.mjs`). Lokalnie, po commicie: `node engine-v3/tools/harness-gate.mjs origin/Enginev3`.

## Subagenci ECC

Subagenci pomagają wewnątrz sesji; nie zastępują sesji tasku, a ich wstępny przegląd nie zastępuje review z orkiestracji. Deleguj zadania subagentom, gdy użytkownik wskaże rolę ECC albo gdy większe zadanie w DBO wymaga niezależnego rozpoznania kodu, przeglądu zmian lub sprawdzenia dokumentacji. Przekaż każdemu subagentowi zakres zadania oraz instrukcje odpowiedniej roli. Wszystkie trzy role analizują i raportują ustalenia bez edycji plików.

- `ecc_explorer`: Prześledź rzeczywistą ścieżkę wykonania. Wskaż pliki i symbole, które potwierdzają ustalenia. Wyszukuj konkretne fragmenty. Proponuj poprawki na prośbę głównego agenta.
- `ecc_reviewer`: Przejrzyj zmiany pod kątem poprawności, bezpieczeństwa, regresji działania i brakujących testów. Zacznij od konkretnych ustaleń. Dla każdego problemu podaj miejsce w kodzie i wpływ na działanie. Pomiń uwagi wyłącznie stylistyczne, chyba że wskazują rzeczywisty błąd.
- `ecc_docs_researcher`: Weryfikuj API, zachowanie frameworków oraz informacje z wydań w źródłach pierwotnych. Podawaj wersje i dokładne odnośniki do dokumentacji lub plików. Zaznacz, których twierdzeń nie udało się potwierdzić.

Źródło ról: https://github.com/affaan-m/ECC/tree/main/.codex/agents

## Agent skills

### Issue tracker

Tasks live in the Todoist project DBO, reached through the Todoist MCP server. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five triage roles as Todoist labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
