# [T-060] Indeks autora wiadomości czatu
Harness: engine-v3/test/chat-author-index-db.integration.mjs
Nauka: zapytanie po autorze w `chat_messages` (zmiana nazwy przez gracza i GM, kasowanie konta) ma indeks `chat_messages_character_idx`; test sprawdza plan prawdziwego zapytania z `renameCharacter`.
Zrobione: migracja 242. Cały `renameCharacter` na postaci ze 150 wiadomościami, PostgreSQL 17, mediana z 7 przebiegów na stronę: 32,9 → 15,6 ms przy 300 tys. wierszy czatu i 77,9 → 14,3 ms przy 1 mln. Sam UPDATE: 18,1 → 3,9 ms i 64,4 → 3,9 ms. Autor z 10 000 wiadomości zyskuje mało albo wcale (76 → 77 ms i 211 → 175 ms), bo czas idzie na zapis wierszy.
Koszt: indeks 2,1 MB (300 tys.) i 7,1 MB (1 mln), budowa 80 i 305 ms i na ten czas wstrzymane zapisy czatu; pojedynczy INSERT bez mierzalnej różnicy, masowe 100 tys. wierszy +14% i +3% (rozrzuty się nakładają).
Niesprawdzone: liczba wiadomości na produkcji (300 tys. i 1 mln to założenie), zimna pamięć podręczna, pomiar pod równoległym ruchem. Bez zmian w UI i regułach, więc bez testu w przeglądarce.
