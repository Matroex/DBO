# [57m] Punkty rankingu kart zależne od przewagi
Harness: GLOSSARY.md
Nauka: wygrana w partii rankingowej daje +3 / +1 / 0 zależnie od przewagi zwycięzcy w punktach sprzed partii (≤50 / 51–100 / >100), osobno w `week` i `month`; przegrana i remis nadal −1. Punkty sprzed partii pochodzą z `RETURNING` upsertu, który blokuje wiersze w stałej kolejności, więc nie dodawaj osobnego odczytu przed blokadą.
Zmienione: `card-play.mjs`, opis reguły w poczekalni i zakładce Ranking, test bazy (progi 50/51/100/101, oba okresy, brak wiersza; remis był już testowany). Test bazy kart przeszedł lokalnie. Migracji brak.
