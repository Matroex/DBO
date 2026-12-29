# [T-005] Baza wiedzy, etap 1: przedmioty, potwory, łup wspólny
Harness: GLOSSARY.md, docs/adr/0013-baza-wiedzy-slowa-z-indeksu.md, engine-v3/test/knowledge.test.mjs, engine-v3/test/knowledge-db.integration.mjs
Nauka: nowe źródło przedmiotów dopisuje się w `knowledge-index.mjs`; reguła `#game section{margin:0}` z `play.css` wygrywa z klasami, więc odstępy sekcji ustawia się selektorem z id.

Zrobione: włączony przycisk „Baza wiedzy”, przedmioty i potwory z linkami w obie strony, łup wspólny, słowa zamiast procentów (też w API), ustawienia w Panelu Twórcy (Parametry gry → Baza wiedzy). Bez migracji.
Sprawdzone: `npm test`, testy bazy `knowledge-db` i `cards-db`, przeglądarka na komputerze i telefonie, zapis i publikacja z kreatora.
Zostało: etap 2 (osobne zadanie). Dungeony, wieże i turnieje świadomie pominięte.
Poprawka po obejrzeniu przez właściciela: nowy wygląd w oprawie gry, działy (Bronie, Zbroje, Biżuteria, Materiały, Inne) z podziałem na miejsce i PvP, kafle ikon, portrety potworów, scalone bliźniacze przedmioty i dopiski u imienników. Sprawdzone ponownie: komputer i telefon.
Potem (decyzja właściciela): okno „Możliwy drop” i World Bossowie też pokazują słowa zamiast procentów; test w knowledge-db.
