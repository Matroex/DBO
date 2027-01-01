# [6jHjJFf7HPghwm4H] Walka na mapie: rzeczy dodane po jej starcie
Harness: engine-v3/test/world-content-fallback-db.integration.mjs
Nauka: Stan postaci jest bieżący, a walka trzyma wersję treści ze startu. Definicje rzeczy postaci w walce czytaj przez `characterDefinitions`, nie przez `revisionDefinitions` z wersją walki.
Zrobione: „Zakończ” i rozliczenie nie zwracają już `internal_error`, gdy postać ma przedmiot, jakość albo technikę spoza wersji walki; brakującą definicję bierzemy z opublikowanej. Bez migracji i zmian danych, wiszące walki rozliczają się same. Test bazy pada na starym kodzie.
