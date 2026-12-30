# [M42] Czat: widzowie kanału dzielą jeden odczyt przez 2 s
Harness: engine-v3/test/chat-db.integration.mjs
Nauka: w pamięci kanału czatu leżą tylko dane wspólne dla widzów; dostęp, `mine` i `characterId` liczy każde żądanie. Nowy zapis zmieniający czat, który ma być widoczny od razu, woła `forgetChat(pool)` po zatwierdzeniu.

Zrobione: `channelRows` w `src/character/chat.mjs`, czyszczenie po wysłaniu i po moderacji. ETag odrzucony: skrót treści nadal liczyłby zapytanie, a ostatnie ID nie widzi usunięć i zmian nazw.
Pomiar (kanał z 5000 wiadomości, 40 widzów co 4 s, 24 s, dwa przebiegi): zapytania o wiersze 240 → 12, ich łączny czas 362–444 ms → 18–20 ms, wszystkie zapytania 720 → 492. Jeden widz: 6 → 6.
Sprawdzone: `npm test`, `npm run test:db -- test/chat-db.integration.mjs` (test pada bez każdego z czyszczeń, z `characterId` dla wszystkich i ze wspólnym kluczem gildii), przeglądarka: własna wiadomość od razu, usunięta przez GM znika.
Zostaje: zmiany avatara, poziomu, tytułu, gildii i nazwy przez gracza widać z opóźnieniem do 2 s. Pamięć jest jednego procesu.
