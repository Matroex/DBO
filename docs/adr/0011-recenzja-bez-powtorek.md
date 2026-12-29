# 0011. Recenzent nie powtarza tego, co już sprawdzone

Zakres skrótów zmienia [0014](0014-kolejka-recenzji.md).

## Kontekst

Recenzent uruchamiał lokalnie `npm test` i `npm run test:db` przy zielonym CI na tym samym head, a po samym dociągnięciu `Enginev3` robił kolejną rundę od nowa.

## Decyzja

Właściciel zatwierdził dwa skróty, opisane w [orkiestracji](../agents/orchestration.md#bez-powtórek): zielone CI na ocenianym head zastępuje lokalne pełne testy, a po samej aktualizacji o bazę ocenia się różnicę. PR harnessu zostaje przy pełnej recenzji. Same nowe pliki testów nie robią z PR-a harnessu, bo harness rośnie prawie z każdą zmianą ([ADR 0002](0002-harness-rosnie-z-kazda-zmiana.md)) i skróty nie objęłyby prawie niczego.

## Odrzucone

- Płytsza recenzja według ryzyka (mniej `interrogate`, pomiarów, przeglądarki): niezatwierdzone.
- Każda zmiana testu jako harness: skróty objęłyby tylko PR-y bez testów.

## Skutki

Próg 8/10, `merge-gate.mjs` i wymóg oceny dla obecnego head bez zmian. Pilnuje Recenzent; skrypt nie widzi, czy testy albo różnicę sprawdzono.
