# [M13] Rzadsze żądania obu wież
Harness: engine-v3/test/tower-cadence.test.mjs
Nauka: rzadsze wysyłanie inputów w grze sterowanej przez serwer wymaga sprawdzenia sterowania i animacji; sama dłuższa przerwa (płaskie 250 ms) pogarsza unik.

Ręczna wieża: 8 → ok. 4,3–4,6 żądań/s, z natychmiastową paczką (125 ms) po zmianie klawiszy. Wspinaczka: 5 → 1 żądanie/s.

Znaleziony przy okazji błąd: pętla zerowała zegar walki, gdy własne żądanie było w drodze. Przy RTT 150 ms walka szła z tempem ok. 0,25× (stary kod), teraz 1,0×.

Kompromisy: przy ciągle tym samym klawiszu stan z serwera (w tym zapowiedź ciosu) przychodzi średnio ok. 55 ms później; zapas na wolną odpowiedź przy wspinaczce (kolejka 100 inputów) spada z ok. 3,8 s do ok. 3 s.

Zamknięcie okna wspinaczki porzuca nie wysłane inputy (teraz do 1 s). Serwer i tak zaczyna wspinaczkę od zera po ponownym wejściu.
