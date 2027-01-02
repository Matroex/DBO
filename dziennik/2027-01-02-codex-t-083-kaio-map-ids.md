# [T-083] Oddzielne mapy fabularne i mapy podboju
Harness: AGENTS.md, engine-v3/test/world-published-catalog.test.mjs, engine-v3/test/guild-planets-db.integration.mjs
Nauka: mapa wbudowana o tym samym ID zasłaniała mapę edytora. Obecność cienia nie oznacza przeniesienia postaci.
Podboje używają teraz guild-conquest-*, a kreator i serwer rezerwują ten prefiks. Migracja 248 zmienia ID zgodnych pozycji i cel lądowania po walce. Zachowuje miejsce powrotu oraz ID map fabularnych.
Test katalogu przed poprawką zwrócił 8 zamiast 10. Po zmianie wszystkie 13 par map jest rozdzielonych. Przeszły testy PostgreSQL teleportacji, migracji, podbojów oraz smoczych kul.
