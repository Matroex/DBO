# [57h] Karty: ręka jak w LoR i okrągły guzik akcji
Harness: engine-v3/test/card-table.test.mjs, engine-v3/test/card-game.test.mjs
Nauka: w ręce z zachodzącymi kartami kafelek (przycisk) to tylko widoczny pasek, a cała karta jest jego dzieckiem; ruchy i animacje mierz od karty, nie od paska.

## Zrobione
- Ręka: rząd przy dolnej krawędzi z uciętym dołem; im więcej kart, tym węższe paski, koszt i nazwa zawsze widoczne. Myszka i kółko wyciągają kartę w całości.
- Telefon: dotknięcie wysuwa rękę, palec w bok powiększa kolejne karty, ruch w górę wyciąga kartę na pole albo do many.
- Kto jeszcze nie może atakować, spada na pole z animacją i ma „zzz” (`asleep` w widoku gry).
- Okrągły guzik po prawej: Atakuj, Blokuj / Nie blokuj, Użyj / Nie używaj, Zatwierdź, Zagraj, Zostaw rękę / Wymień, Koniec tury (przygaszony, gdy jest jeszcze ruch; świeci, gdy nie ma). Zastąpił osobne przyciski.
- Grafika guzika [57k]: wystarczy plik `assets/cards/guzik.webp` (poza gitem).

## Po review
- Guzik ignoruje kliknięcie przez 500 ms od zmiany napisu (podwójne kliknięcie nie wykonuje następnej akcji); przy wybranym atakującym albo ewolucji „Koniec tury” jest wyłączone.
- Wyciągnięta karta chowa się, gdy mysz idzie w górę nad pasek albo fokus wychodzi z ręki; nowy stan partii nie gubi karty spod palca.
- Testy zabezpieczeń; każdy pada po usunięciu swojego warunku. W przeglądarce sprawdzone: podwójne kliknięcie i mysz nad paskiem.

## Sprawdzone
- `npm test`.
- Przeglądarka (Edge przez CDP), partia dwóch graczy: 1400×800, telefon 390×844 i 844×390 z emulacją dotyku. Zrzuty i GIF-y w `evidence/2026-12-25-57h-reka-guzik/`.

## Zostało
- Prawdziwy telefon i tryb ograniczonego ruchu niesprawdzone.
- „Nie blokuj” i „Nie używaj” tylko w testach, nie w przeglądarce. Plakietkę „zzz” powiększono po zrzutach.
- Właściciel ogląda zrzuty przed merge'em.
