# [6jHm4CjPJQVWGj6q, 6jHjj4xrV3jfHh4q] Przywracanie starszej wersji i braki po zabezpieczeniach publikacji
Harness: engine-v3/test/studio-published-items-db.integration.mjs, engine-v3/test/publication-during-activity-db.integration.mjs
Nauka: przywracana wersja może nie znać nowszych systemów gry, więc audyt liczy dla niej domyślne zasady i zgłasza przedmioty, które ich nie dotyczą. Przywracanie przenosi opublikowane zasady łowienia razem z przedmiotami, które dają. Przedmiot bez końca ulepszeń nie ma limitu, więc jego bonusy znaku liczą się dalej tą samą krzywą.

Zrobione: przywrócenie wersji sprzed łowienia; bonus znaku na przedmiocie bez końca ulepszeń powyżej limitu; testy startu treningu i zapisu na turniej po publikacji w trakcie sesji ducha.
Sprawdzone: nowe testy padają bez poprawki (dla treningu i turnieju: bez reguły nowego limitu).
Zostało: wersje sprzed statystyk mobów z migracji 212 nadal nie dają się przywrócić (walidator nie przyjmuje ich pól); decyzja właściciela: zostawić bez zmian, bez osobnego zadania. Przywrócona wersja sprzed łowienia ma obecne zasady łowienia, a bonus znaku na przedmiocie bez końca ulepszeń rośnie dalej powyżej limitu; oba zachowania zostają.
