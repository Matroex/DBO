# [L23] Ranking: logo gildii i teksty tylko dla zwracanej strony

Harness: engine-v3/test/ranking-db.integration.mjs

`characterRanking` trzyma w CTE miejsce i wynik jako liczby. Tekst i `guild_logo` powstają dopiero dla 20 zwracanych wierszy. Odpowiedź API się nie zmienia.

Pomiar: PostgreSQL 17.12 z obrazu `postgres:17`, 100 000 postaci (60% w 2000 gildii), 500 000 walk; czas samego zapytania strony, mediana z 9 przebiegów na przemian, exp strona 1:

| Postaci, JIT | Przed | Po |
|---|---|---|
| 100 000, domyślny (włączony) | 580 ms | 273 ms |
| 100 000, wyłączony | 324 ms | 304 ms (w granicy szumu) |
| 10 000, domyślny | 34 ms | 21 ms |

Skąd zysk przy 100 000: podzapytanie o logo wykonywało się 97 983 razy i podnosiło szacowany koszt planu do 845 tys. (próg `jit_above_cost` to 100 tys.), więc PostgreSQL kompilował zapytanie przy każdym wywołaniu. Po zmianie koszt to 25 tys. (bosses 56 tys.). Przy 10 000 to same pętle podzapytania.

Nie znikło: sortowanie całej tabeli pod `row_number` (przy 100 000 na dysku, `work_mem` 4 MB) i sortowanie top-N po miejscu, teraz po `bigint`. Przy wyłączonym JIT niektóre kategorie z licznikami wyszły po zmianie o 5-10% wolniej w granicach rozrzutu: stary plan używał równoległego sortowania, nowy nie.

Sprawdzone: 275 zapytań (11 kategorii, 5 szukanych tekstów, 5 stron) daje te same wiersze, kolejność, nazwy i typy kolumn na 100 000 i 10 000; nowy test przechodzi na starym i nowym kodzie, a pada dla miejsc sortowanych jak tekst, logo po złym id i logo bez filtra rodzaju.

Nauka: w tym zapytaniu `ORDER BY rank` wskazuje kolumnę wynikową (tekst), dlatego sortuje się po `ranked.rank` i `p.rank`. Podzapytanie liczone dla każdego wiersza potrafi przez szacowany koszt włączyć JIT, więc mierz z `jit` jak w produkcji i sprawdź sekcję `JIT:` w planie.
