# [M39] Koniec odliczania wojny nie przeładowuje gildii co sekundę
Harness: engine-v3/test/guild-tab-data.test.mjs
Nauka: odświeżenie wywoływane z zegara co sekundę nie może zależeć od tego, że stan zniknie. Potrzebuje odstępu i blokady na czas trwania, bo `refreshGuild` unieważnia wcześniejsze wywołanie i przy wolnej odpowiedzi ekran stoi (wzór: `warEndRefresh` w `public/guild-view.mjs`).
Zrobione: jedno odświeżenie na `endsAt`, ponowienie po 10 s, nigdy w trakcie poprzedniego. W przeglądarce 40 s na 00:00 przy odpowiedzi 1,5 s: 40 pobrań wojen i zamrożony ekran przed, 4 pobrania i świeże fragi po; prawdziwy koniec wojny znika jednym pobraniem.
Zostaje: scalać po #170 (M36), na którym gałąź stoi. Przy zegarze klienta przed serwerem karta czeka na zamknięcie do 10 s dłużej.
