# [T-008] Odrodzenie, ściana poziomu i Boska presja za wyłącznikiem
Harness: engine-v3/test/rebirth-db.integration.mjs, engine-v3/test/spirit-revision.test.mjs, engine-v3/test/bonus-labels.test.mjs, docs/adr/0015-odrodzenie-i-sciana.md, GLOSSARY.md
Nauka: nowa definicja `combat_rules` musi trafić na listę w `content/studio-repository.mjs` i do walidatora, inaczej kreator odrzuca zapis (`unsupported_content_kind`), a `npm test` tego nie widzi. Odczyty zasad są pamiętane pod id rewizji, więc test włącza ustawienie nową rewizją, nie edycją opublikowanej.
Zrobione: ściana i kara EXP, presja, odrodzenie z 18 kategoriami i licznikami (migracja 232), strona Wzmocnienia → Odrodzenie, wiersz w profilu, pozycja presji w menu, progi technik 600/800, kreator, „Odnowienie” World Bossa. Sprawdzone: npm test, testy bazy (w tym dwa kliknięcia naraz; test pada po usunięciu blokady), przeglądarka komputer i telefon na lokalnej kopii.
Po decyzjach właściciela doszło Drzewko Odrodzenia (16 węzłów na ścieżkę z domyślnymi nazwami, bez efektów, kreator) i zaakceptowane grafiki w `assets/ui/rebirth/`, wygląd strony wg zaakceptowanego panelu.
Zostało: umiejętności węzłów, siła i koszt węzła 1 oraz cena resetu (właściciel), potwierdzenie liczb przed włączeniem.

Po review (7/10): World Boss liczony z postaci bez Boskiej presji; fragi tylko z wojny gildii (słownik), „+9” bez wędek i Energii KI, „Moc postaci” bez przemiany; przy wyłączonym systemie bez blokady i bez pytania po każdym poziomie. Nauka: przeciwnik budowany ze statystyk gracza potrzebuje migawki bez kar tylko dla gracza, a test licznika nie może zależeć od losowego wyniku walki.

„Chwała” w odrodzeniu liczy się od zera (decyzja właściciela): tylko punkty ponad startowe 500.
