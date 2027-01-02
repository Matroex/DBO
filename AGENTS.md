# DBO

Pracują agenci OpenBota: orkiestrator nie implementuje, najwyżej dwa zadania implementacyjne naraz według pstack, review robi niezależny Recenzent i tylko on scala, wyłącznie do `Enginev3`: [orkiestracja](docs/agents/orchestration.md).

## Komendy (w `engine-v3/`)

- Instalacja: `npm ci`
- Lint, typy, build i testy: `npm test`
- Sam lint: `npm run lint`. Same typy: `npm run typecheck`
- Testy bazy na jednorazowym PostgreSQL (Docker), każdy plik na własnej bazie: `npm run test:db` albo `npm run test:db -- test/<nazwa>.integration.mjs`. Dodany lub zmieniony test uruchom przed oddaniem. Pliki z `tools/db-tests.mjs` (`ownStack`) działają tylko w CI.
- Testy bazy i przeglądarki uruchamia CI na PR (`.github/workflows/engine-v3-db.yml`).
- CI trwa ok. 2× dłużej niż zwykle (`gh run list`)? Zobacz, na którym kroku stoi job. Zwis GitHuba przed testem: anuluj i puść ten sam head. Zwis na teście: zbadaj, nie ponawiaj w ciemno.
- Działanie w przeglądarce: skill `verify-dbo-engine`.
- Przed zmianą plików przeczytaj, czego nauczyły poprzednie zadania: `node engine-v3/tools/lessons.mjs <ścieżki>`.

Gałęzie wychodzą z `Enginev3` i tam idą pull requesty (`gh`).

## Reguły i co je wymusza

| Reguła | Wymusza |
|---|---|
| Bez nowych błędów lintu, w tym w `src/` niezaczekanych zapytań `.query()` i promise'ów ze znanym typem (wywołań na `any` reguła nie widzi) | `npm run lint`; stary dług w `eslint-suppressions.json` |
| `src/`: bez `loadMap` w pętli i `FOR UPDATE` na `content_revisions` | `npm run lint`; stare w `eslint-suppressions.json` |
| Walka, trening i łup czytają z questa tylko bieżący etap | `engine-v3/test/quest-step-db.integration.mjs` |
| Bez nowych błędów typów w `src/` | `npm run typecheck`; stary dług w `typecheck-baseline.json` |
| CI uruchamia każdy test bazy (nowego nigdzie nie dopisujesz) i każdy test `.sql` | `npm run test:db`, `tools/harness.test.mjs` |
| Fabularne mapy planeta-* i podboje mają rozłączne ID. Stare pozycje migrują tylko przy zgodnej obecności bez cienia | `engine-v3/test/world-published-catalog.test.mjs`, `engine-v3/test/guild-planets-db.integration.mjs` |
| Formularz kreatora z własnym „Zapisz” jest na wspólnej liście `public/creator-sections.mjs` („Zapisz wszystko”, Ctrl+S, „Opublikuj”, ostrzeżenie przy zamknięciu) | `engine-v3/test/creator-sections.test.mjs` (w `npm test`) |
| Test woła kod, a nie dopasowuje tekstu modułu z `src/` lub `public/` | `npm run lint` (`no-restricted-syntax`); stare w `eslint-suppressions.json` |
| Test w przeglądarce otwiera kartę przez `isolatedPage()`: inaczej żądanie wisi po zniknięciu ostatniej trasy (`{times:1}`, `unroute`) | `npm run lint` (`no-restricted-syntax`), `engine-v3/test/browser-page.test.mjs` |
| Wymagany check `schema` czeka na każdą część workflow bazy i pada, gdy któraś nie przejdzie | `tools/harness.test.mjs` |
| Istniejących migracji nie zmieniasz, nie usuwasz ani nie przenosisz, dodajesz nowe z numerem wyższym niż w bazie | krok w `.github/workflows/engine-v3.yml` (na pull requeście) |
| Względne linki w plikach `.md` prowadzą do istniejących plików | `tools/links.test.mjs` (w `npm test`; bez `DZIENNIK.md` i `archiwum/`) |
| Folder lub luźny moduł w `engine-v3/src` ma dział w `engine-v3/tools/owners.json` | `engine-v3/tools/owners.test.mjs` (w `npm test`) |
| Pamięć podręczna w pamięci procesu (TTL) ma test z SQL jako wzorcem (remisy, polskie znaki) i współdzielenie odczytu; wzór: `engine-v3/test/arena-ranking-db.integration.mjs` | brak, pilnuje review |
| PR z kodem ma wpis w `dziennik/` (niżej); `DZIENNIK.md` jest zamknięty | `tools/harness-gate.mjs` (`.github/workflows/harness.yml`) |
| Numery migracji i ADR się nie powtarzają | `tools/harness.test.mjs` |
| Zmienna `DBO_*` czytana przez grę dociera z `.env` przez oba Compose i jest w `.env.example` (wyjątki z podziałem na pliki w teście); dumpy bazy są poza gitem | `tools/harness.test.mjs` |
| Zadanie CI ma limit czasu do 20 minut | `tools/harness.test.mjs` |
| `AGENTS.md` ma najwyżej 8000 znaków | `tools/harness.test.mjs` |
| Zabezpieczenie (blokada, `freeze`, odrzucenie spóźnionej odpowiedzi) ma test, który pada po jego usunięciu; sprawdź to, usuwając je. Przy zmianie blokad test przechodzi każdy wynik akcji równolegle z tym, co blokuje te same wiersze (klucz obcy też blokuje), wzór: `engine-v3/test/pvp-war-db.integration.mjs` | brak, pilnuje review |
| Po review nie powtarzasz testów ręcznych, które przeszły, chyba że zmiana ich dotyka; testujesz nowe i niesprawdzone. CI leci w całości | brak, decyzja użytkownika |
| Scala tylko przez `node engine-v3/tools/merge-gate.mjs <nr>` (recenzję zaczyna `--review <nr>`): skrypt i gałąź mają aktualny `Enginev3`, `CLEAN`, wszystkie przebiegi zielone, ostatnia ocena ≥ 8/10 dla obecnego head | ten skrypt i hook w `.claude/settings.json` |
| Zmiana harnessu ma bardzo szczegółową recenzję, inaczej ocena to najwyżej 7 ([orkiestracja](docs/agents/orchestration.md#recenzja-zmian-harnessu)) | brak, pilnuje Recenzent |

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

Subagenci pomagają wewnątrz sesji; nie zastępują workera z przydziału, a ich wstępny przegląd nie zastępuje review z orkiestracji. Deleguj zadania subagentom, gdy użytkownik wskaże rolę ECC albo gdy większe zadanie w DBO wymaga niezależnego rozpoznania kodu, przeglądu zmian lub sprawdzenia dokumentacji. Przekaż każdemu subagentowi zakres zadania oraz instrukcje odpowiedniej roli. Wszystkie trzy role analizują i raportują ustalenia bez edycji plików.

- `ecc_explorer`: Prześledź rzeczywistą ścieżkę wykonania. Wskaż pliki i symbole, które potwierdzają ustalenia. Wyszukuj konkretne fragmenty. Proponuj poprawki na prośbę głównego agenta.
- `ecc_reviewer`: Przejrzyj zmiany pod kątem poprawności, bezpieczeństwa, regresji działania i brakujących testów. Zacznij od konkretnych ustaleń. Dla każdego problemu podaj miejsce w kodzie i wpływ na działanie. Pomiń uwagi wyłącznie stylistyczne, chyba że wskazują rzeczywisty błąd.
- `ecc_docs_researcher`: Weryfikuj API, zachowanie frameworków oraz informacje z wydań w źródłach pierwotnych. Podawaj wersje i dokładne odnośniki do dokumentacji lub plików. Zaznacz, których twierdzeń nie udało się potwierdzić.

Źródło ról: https://github.com/affaan-m/ECC/tree/main/.codex/agents

## Agent skills

### Issue tracker

Tasks live in the Todoist project DBO, reached through the Todoist MCP server. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five triage roles as Todoist labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Decyzje i badania

Przy wyborze czytaj [zasady decyzji](docs/agents/principles.md). Nowy pomysł badaj według [research.md](docs/agents/research.md). [Cele i mierniki](docs/agents/goals.md).

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
