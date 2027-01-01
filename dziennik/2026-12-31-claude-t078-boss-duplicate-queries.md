# [L15] Start i rozliczenie walki z bossem bez powtórzonych zapytań
Harness: engine-v3/test/world-map-boss-db.integration.mjs
Nauka: `prepare` startu walki oddaje sprzęt ze swojej migawki, a rozliczenie ma go w kontekście walki; limit dzienny bossa bierze go stamtąd zamiast czytać postać od nowa.

Dwie powtórki z opisu zadania (ręcznie liczony limit przy starcie, `bossLimitBonus` wołany dwa razy) usunął już M12 (#109). Zostały inne na prawdziwej ścieżce: start czytał postać i zasady `boss_daily` po dwa razy, rozliczenie zwycięstwa czytało postać trzeci raz dla limitu.
Pomiar na jednorazowym PostgreSQL (WorldService z prawdziwymi adapterami, `centralforest:boss`, zimny / ciepły cache treści): start 38 -> 36 / 25 -> 23 zapytań, odczyty postaci 2 -> 1; rozliczenie zwycięstwa 39 -> 38 / 30 -> 29, odczyty postaci 3 -> 2. Limity, nagrody, zasady i blokady bez zmian.
Zostało: rozliczenie czyta postać osobno dla walki i dla nagrody za zabicie (dotyczy każdej walki, nie tylko bossa).
