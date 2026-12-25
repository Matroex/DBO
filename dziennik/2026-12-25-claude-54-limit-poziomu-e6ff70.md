# [54] Limit poziomu 1 000 000
Harness: engine-v3/test/level-limit.test.mjs, engine-v3/test/level-limit-db.integration.mjs, .github/workflows/engine-v3-db.yml
Nauka: wymagany EXP ma do ok. 440 cyfr. Nie zamieniaj go na `Number`, nie pętluj po wszystkich poziomach przy walidacji zasad, a nowe kolumny trzymające EXP postaci dawaj jako `numeric(1000,0)`. Po zmianie krzywej nic nie może liczyć EXP ze starej, przypiętej rewizji.

Zrobione: limit 1 000 000, przyrost 0,1% powyżej 200, od 200. poziomu postaci mob i boss dają ×0,5 EXP (parametry `mobPenaltyLevel`, `mobPenaltyMultiplier` w zasadach doświadczenia), kreator pokazuje wymagany EXP dla wybranych poziomów, wpłata EXP do gildii i ustawianie EXP przez GM przyjmują duże liczby, duże liczby skracane do postaci `6,35e439`.

Migracja 219 sama przelicza postacie powyżej 200 (poziom i procent paska zostają), więc przed wdrożeniem nie trzeba nic sprawdzać ręcznie na serwerze.

Sprawdzone: `npm test`, testy bazy, gra i kreator w przeglądarce (publikacja 348 ms).

Po review: nagrody EXP z questów liczy opublikowana krzywa (nie rewizja przypięta do questa), GM nie zapisze EXP ponad próg poziomu (duży „bank” zawiesza rozliczenie), panel gildii skraca ogromny EXP.
