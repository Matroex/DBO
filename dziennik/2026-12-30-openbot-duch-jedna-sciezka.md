# Trening Ducha: bonusy liczy jedna ścieżka
Harness: engine-v3/test/guild-boss-batch-parity-db.integration.mjs, engine-v3/test/spirit-revision.test.mjs
Nauka: nowe źródło bonusu ducha dodajesz tylko w `spiritModifiersLoader`; `loadSpiritModifiers` to ten sam loader dla jednej postaci.
Po M37 były dwie kopie wzoru i test parzystości widział tylko źródła obecne w jego danych. Test przypina teraz konkretne liczby
(40, 61, 49, wzięte ze starego kodu) i pada po usunięciu statystyk, edukacji gildii albo odrodzenia.
Recenzja: id wielkimi literami z adresu dawało same zera; test parzystości sprawdza teraz oba zapisy.
Zapytania jednej postaci: 7 → 8 z pustą pamięcią treści, 5 → 1 z zapełnioną. Zasady gry bez zmian. Przeglądarki nie sprawdzano (brak zmian UI).

Pozostałe lekcje po #165–#172 bez zmiany harnessu: podpięcia w `play.mjs` bez testu (statyczna bramka nie odróżni
sprawdzonego podpięcia od niesprawdzonego, a test na tekście modułu lint już odrzuca); „najpierw pomiar” mówi
`docs/agents/research.md` i M33 oraz M35 właśnie tak wyłapały nieaktualne opisy.
