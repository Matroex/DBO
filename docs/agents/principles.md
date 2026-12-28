# Zasady decyzji

Czytaj, gdy zadanie zostawia Ci wybór. Są tu tylko zasady, których nie zapisują [AGENTS.md](../../AGENTS.md), [ADR](../adr/) ani [niezmienniki](../../engine-v3/docs/invariants.md). Te trzy i polecenie użytkownika mają pierwszeństwo.

1. **Zasady gry zmienia właściciel.** Liczby walki i inne zasady gry ruszasz tylko na jego prośbę. Własny pomysł najpierw [zbadaj](research.md) i pokaż jako propozycję. Skąd: balans [46] został cofnięty po obejrzeniu skutków ([ADR 0007](../adr/0007-redukcje-w-pvp-mnozone.md), [wpis](../../dziennik/2026-12-26-claude-cofniecie-46-balans-e5c084.md)).
2. **Jeden wybrany wariant.** Gdy właściciel wybierze, pozostałe warianty usuwasz; przełącznik dodajesz tylko na prośbę. Skąd: [stół kart](../../dziennik/2026-12-25-claude-57k-stol-guzik.md), [Holo](../../dziennik/2026-12-24-claude-57g-karty-ilustracje-holo-cfb624.md).
3. **Wygląd pokazujesz, nie opisujesz.** Przy zmianie wyglądu zrób zrzuty z działającej gry (ruch: nagranie lub GIF) i zapisz je lokalnie w `evidence/`, poza gitem. W PR podaj ścieżkę i co sprawdzono. Repozytorium jest publiczne: zrzutów ani grafik kart do niego nie dodawaj. Skąd: właściciel ogląda zrzuty przed merge ([57h](../../dziennik/2026-12-25-claude-57h-karty-reka-guzik-323468.md), [57j](../../dziennik/2026-12-25-claude-57j-karty-atak.md)).

Nową zasadę dopisujesz tylko z decyzji użytkownika, z linkiem „Skąd”. Zasadę, którą zaczęła wymuszać bramka, usuń.
