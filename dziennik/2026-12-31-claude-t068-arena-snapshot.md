# [T-068] Arena czyta snapshot atakującego raz
Harness: engine-v3/test/arena-db.integration.mjs
Nauka: premię chwały areny bierz z uczestników załadowanych przez loadCompetitiveParticipants (competitiveParticipants w resolveRecordedDuel), nie z drugiego snapshotu. presetParticipants to coś innego: oznacza walkę drużynową i wyłącza medale oraz kulę.

Zrobione: usunięty osobny loadPlayerSnapshot w fightArena. Walka areny z premią chwały 7: 56 → 55 zapytań, odczyty stanu postaci 3 → 2, sława +17/-10 przed i po.
Sprawdzone: test/arena-db.integration.mjs na prawdziwym PostgreSQL (przed zmianą pada tylko na liczbie odczytów), npm test.
Zostało: czas walki nie był mierzony; UI bez zmian, więc bez przeglądarki.
