# Rozbudowa zawartości i mechanik w Engine v2

Content Studio operuje na wersjach katalogu w PostgreSQL. GM może utworzyć szkic, dodać definicję lub zmodyfikować istniejącą, sprawdzić powiązania i przekazać szkic administratorowi. Administrator aktywuje sprawdzoną wersję albo przywraca wersję archiwalną. Każda aktywacja zachowuje historię. Istniejące postępy i rozliczone nagrody pozostają zapisane.

W edytorze można zmieniać statystyki startowe, misje i nagrody, przeciwników i ich łup, techniki, przedmioty, receptury, skrzynie oraz parametry dostępnych mechanik. Identyfikatory są trwałe. Nowe mapy, punkty startowe, portale i rozmieszczenie obiektów edytuje się w zakładce Mapy Panelu Twórcy. Wydanie może objąć treść i mapy razem: serwer publikuje je i zatwierdza geometrię w jednej transakcji, a przy błędzie odwołań wycofuje całość. Instrukcja właściciela i zachowanie rozpoczętych aktywności: [creator-panel.md](creator-panel.md).

Nowy rodzaj mechaniki dodaje się do kodu silnika:

1. Umieść zasady obliczeń w `src/domain`. Zdefiniuj obsługiwane parametry oraz ich walidację po stronie serwera.
2. Jeśli parametry mają być edytowalne, dodaj typ lub wariant definicji, wartości początkowe w kolejnej migracji SQL oraz walidację jej odwołań w audycie Content Studio. Sprawdź, czy reguła używa bieżącej wersji katalogu, czy wersji przypiętej do rozpoczętej aktywności.
3. Zarejestruj komendę po stronie serwera. Postać, koszt, wynik i uprawnienia wyznaczaj na serwerze. Operacje zmieniające stan zapisuj atomowo, z identyfikatorem ponowienia, jeśli klient może utracić odpowiedź i powtórzyć żądanie.
4. Podłącz formularz lub widok do istniejącego klienta. Sprawdź obliczenia oraz ścieżkę od zapisu i publikacji definicji do jej użycia przez konto gracza w osobnej bazie testowej.

Rozszerzenia katalogu korzystają z typowanych wartości i dozwolonych efektów. Rozszerzenia wykonywalne przechodzą przez repozytorium i wdrożenie silnika.
