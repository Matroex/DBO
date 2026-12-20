# DBO

## Subagenci ECC

Deleguj zadania subagentom, gdy użytkownik wskaże rolę ECC albo gdy większe zadanie w DBO wymaga niezależnego rozpoznania kodu, przeglądu zmian lub sprawdzenia dokumentacji. Przekaż każdemu subagentowi zakres zadania oraz instrukcje odpowiedniej roli. Wszystkie trzy role analizują i raportują ustalenia bez edycji plików.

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
