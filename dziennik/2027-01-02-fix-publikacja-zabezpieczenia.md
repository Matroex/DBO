# [6jHjj4xrV3jfHh4q] Zabezpieczenia publikacji: krzywa wzrostu, źródła wycofanych przedmiotów, przywracanie
Harness: engine-v3/test/publication-during-activity-db.integration.mjs, engine-v3/test/creator-tools.test.mjs
Nauka: Gdy walka na starszej wersji bierze limit z nowszej publikacji, bierze też resztę reguł, od których zależy wynik. Sprawdzenie wydania i publikacja mają dawać ten sam werdykt: nie filtruj błędów audytu po nazwie powodu.
Zrobione: przedmiot ulepszony ponad limit wersji walki liczy się w całości regułami skalowania z publikacji; audyt wycofanych przedmiotów obejmuje handlarzy i łowienie; sprawdzenie starej wersji audytuje przenoszone przedmioty tak jak przywrócenie. Testy padają na starym kodzie. Bez migracji. Zostało: pozostałe źródła przedmiotów poza tym audytem.
