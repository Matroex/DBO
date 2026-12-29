# Baza wiedzy: indeks na serwerze, tylko słowa

Data: 2026-12-29 (T-005)

Gracz widzi, skąd zdobyć przedmiot, także warstwy ukryte w grze, ale nie zna szans liczbowych (decyzja właściciela).

- `engine-v3/src/content/knowledge-index.mjs` buduje całość z jednej opublikowanej rewizji i ze źródeł zapisanych w kodzie. Niczego nie przepisujemy ręcznie. **Nowe źródło przedmiotów dopisuje się tutaj**, inaczej gracz go nie zobaczy.
- Do odpowiedzi trafia wyłącznie słowo. Próg, ukrywanie i ręczne słowa działają przy budowie indeksu, więc ukryta rzecz w ogóle nie opuszcza serwera.
- Ustawienia to `combat_rules/knowledge` w treści. Domyślne są w `knowledge-rules.mjs`, a wpis powstaje przy pierwszym zapisie w kreatorze, więc migracja nie jest potrzebna.
- Droga przez pojemniki dostaje słowo z szansy łącznej.
- Świadomie poza etapem 1: dungeony, wieże, turnieje, sklep za Smocze Monety (jako źródło; zawartość jego paczek jest pokazana), oraz wymiana i nagrody wyliczane przy użyciu (księgi technik, Karty z Boosterów). Łup grupowego bossa liczony jest na jedno losowanie, łowienie dla wędki +0 z najlepszą przynętą.
- Przedmioty o identycznych danych (nazwa, obrazek, statystyki, miejsce, poziom, rasy, rzadkość) są jednym wpisem z sumą źródeł; ukrycie jednego ukrywa oba. Pozostali imiennicy dostają dopisek (poziom, rzadkość, kolor albo „PvP”). Danych gry to nie zmienia.
- Lista przedmiotów idzie działami i miejscami ekwipunku (`departments` w `knowledge-index.mjs`), nie jedną długą listą (właściciel odrzucił pierwszy wygląd).
- Te same słowa (`content/chance-words.mjs`) dają okno „Możliwy drop” i strona World Bossów; ich API nie zwraca procentów (decyzja właściciela). Panel Twórcy nadal pokazuje liczby.
