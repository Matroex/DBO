# [M46] Obecność na mapie pyta rzadziej, gdy nikt się nie rusza

Harness: engine-v3/test/movement-input.test.mjs

Nauka: `world-presence` to też heartbeat, więc najdłuższa przerwa (`presencePoll.idle`) plus `PRESENCE_REFRESH_SECONDS` musi zostać wyraźnie poniżej `PRESENCE_TTL_SECONDS`; pilnuje test. Dłuższa przerwa między odczytami wymagała progu skoku w `trackPeers` zależnego od przerwy.

Zrobione: po 5 odczytach bez zmian (pozycje graczy w pobliżu, skład i status listy pola, własna pozycja) przerwa 4 s. Własny krok i cudzy ruch przywracają 1 s (2,5 s bez graczy w pobliżu). Z World Bossem na mapie nie zwalniamy. Widoczne dla gracza: po spoczynku cudzy ruch, wejście na pole i nowego bossa widać do 4 s później (przy graczach było do 1 s, bez nich do 2,5 s).

Sprawdzone w przeglądarce (Chromium, lokalny stos, 60 s na pomiar, 1 przebieg na stronę): samemu 24 → 14 żądań/min, dwóch stojących 60 → 14. Cudzy ruch po spoczynku: 1,0–1,4 s → 0,7–3,9 s (8 ruchów). Stojący gracz: wpis w bazie najwyżej 8 s (próg 15 s), na liście stale online, PvP na nim działa.
