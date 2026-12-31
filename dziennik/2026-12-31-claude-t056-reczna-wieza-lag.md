# [T-056] Ręczna wieża przy wolnym łączu: pomiar, testy i zawieszone żądanie
Harness: engine-v3/test/tower-cadence.test.mjs
Nauka: pełna kolejka wejść to zawieszone żądanie, nie błąd gry: minigra czeka. Uniku przy wolnym łączu nie poprawiono, bo każdy zmierzony sposób rusza tempo walki albo regułę cofania klawiszy; to decyzja właściciela.

## Zrobione
- Wspinaczka i minigry Kaio: gdy serwer nie odpowiada, a kolejka ma 100 wejść, okno pokazuje „Czekam na serwer…” i stoi. Po odpowiedzi gra idzie dalej bez przewijania. Wcześniej 101. wejście rzucało `climb_queue_full` i kończyło sesję (po ok. 4 s zwisu).
- Testy: puls ręcznej wieży 25 ms, wysyłka wspinaczki co 1 s, zawieszone żądanie. Zapamiętanie wysłanych klawiszy (`sent` w `createManualTowerClock`) miało już test z M13.
- Limit paczki, tempo walki, serwer i reguły gry bez zmian.

## Pomiar: udane uniki i tempo walki
Symulacja: prawdziwy zegar klienta i prawdziwy silnik walki, RTT ±10%. Uniki dla czasu reakcji 200/250/300 ms, potem tempo względem czasu rzeczywistego. Dwa modele gracza: „odruch” (klawisz od razu po reakcji) i „wyczucie” (klawisz, gdy na animacji zostało ok. 250 ms).

Warianty: A = dziś (paczka 16×25 ms). B = paczka 10 tylko podczas zamachu bossa. C = klawisz datowany na chwilę naciśnięcia. D = paczka 10 zawsze. „12”, „14” = paczka 12 lub 14 zawsze.

Model „odruch”:

| RTT | A (dziś) | 14 | 12 | B | C | D |
|---|---|---|---|---|---|---|
| 25 ms | 35/45/60 %, 1,00× | jak A | jak A | jak A | jak A | jak A |
| 150 ms | 78/83/95 %, 1,00× | jak A | jak A | jak A | jak A | jak A |
| 250 ms | 100/84/60 %, 1,00× | 100/84/60, 1,00× | 100/84/60, 1,00× | 100/88/70, 0,99× | 100/99/92, 1,00× | 100 %, 0,95× |
| 400 ms | 34 %, 0,96× | 71 %, 0,85× | 100 %, 0,73× | 100 %, 0,85× | 59/49/39 %, 0,96× | 100 %, 0,61× |
| 600 ms | 50 %, 0,65× | 71 %, 0,57× | 100 %, 0,49× | 100 %, 0,54× | 100/95/78 %, 0,65× | 100 %, 0,41× |

Model „wyczucie”:

| RTT | A (dziś) | 14 | 12 | B | C | D |
|---|---|---|---|---|---|---|
| 25 ms | 100 %, 1,00× | jak A | jak A | jak A | jak A | jak A |
| 150 ms | ok. 99–100 %, 1,00× | jak A | jak A | jak A | jak A | jak A |
| 250 ms | 41/40/40 %, 1,00× | 41/40/40, 1,00× | 41/40/40, 1,00× | 52 %, 0,99× | 58/57/55 %, 1,00× | 73 %, 0,95× |
| 400 ms | 1 %, 0,96× | 25 %, 0,85× | 95 %, 0,73× | 99 %, 0,85× | 1 %, 0,96× | 100 %, 0,61× |
| 600 ms | 50 %, 0,65× | 70 %, 0,57× | 100 %, 0,49× | 100 %, 0,54× | 93/89/78 %, 0,65× | 100 %, 0,41× |

Wariant „12 tylko podczas zamachu”: przy 400 ms 86 % (odruch) i 69 % (wyczucie), 0,89×. Konfliktów ticku nie było w żadnym przebiegu.

## Do decyzji właściciela
- A: zostawić. Tempo bez zmian, unik od ok. 250 ms zależy od tego, jak gracz wciska klawisz.
- B: mniejsza paczka tylko podczas zamachu. Przy 400 ms ok. 100 % uników, tempo 0,85× zamiast 0,96×. Rekomendacja, jeśli ważniejszy jest unik.
- C: datowanie klawisza na naciśnięcie. Tempo bez straty, pomaga przy 250 i 600 ms, prawie nie pomaga przy 400 ms. Zmienia regułę „nowe klawisze cofają się najwyżej o 125 ms”.
- D: mniejsza paczka zawsze. Uniki najlepsze, walka przy 400 ms w tempie 0,61×.

## Podwójne trafienie
Możliwe tylko, gdy odstęp ataków bohatera jest krótszy niż paczka (ok. 400 ms). Przy szybkości 0 odstęp to 1500 ms przy +100 %, 750 ms przy +300 %, 500 ms przy +500 %. Praktycznie teoretyczne i daje to samo co trzymanie klawisza. Poprawka wymaga flagi wykonania po stronie serwera (dział Walka i balans), nie zrobiona.

## Sprawdzone
- `npm test`: 1273 testy, 1272 zielone, 0 czerwonych, 1 pominięty.
- Cztery mutacje (bez zapisu wysłanych klawiszy, puls 100 ms, wysyłka co 200 ms, dawny `throw`): za każdym razem 1 test czerwony.
- Przeglądarka na odizolowanym stosie: walka w ręcznej wieży przeszła do końca (tick 203, stan w bazie `finished`). Prawdziwe okna wspinaczki i Kaio z atrapą API, która nie odpowiada przez ok. 10 s: „Czekam na serwer…”, potem paczki dalej po 25 ticków na sekundę, bez błędów. `requestAnimationFrame` był w tej próbie zastąpiony `setTimeout`, bo przeglądarka agenta dławi klatki.

## Nie sprawdzone
Prawdziwe łącze i prawdziwi gracze (modele gracza to przybliżenie), dotyk, warianty B–D w przeglądarce, kompensacja opóźnienia po stronie serwera.
