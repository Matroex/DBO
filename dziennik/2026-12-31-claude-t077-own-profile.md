# [T-077] Własny profil pobiera listę znajomych raz (L24)
Harness: engine-v3/test/online-process-db.integration.mjs
Nauka: `publicProfile` zwraca już `friends`, takich samych dla właściciela i obcych. Własny profil nie woła `/friends`; z tej odpowiedzi brał tylko `incoming`, którego od przeniesienia zaproszeń do Raportów nic na profilu nie wyświetla.
Zrobione: usunięte drugie żądanie w `refreshOwnProfile`. Sprawdzone w Chromium na lokalnym stosie (5 otwarć przed i po): 2 żądania i 16 zapytań SQL → 1 i 11, tekst własnego i cudzego profilu bez zmian. Test przeglądarkowy pada bez poprawki. Zostało: każde przerysowanie ekranu na zakładce profilu (`showPage(..., true)`) pobiera profil od nowa; w bezczynności (30 s) nie zdarzyło się ani razu.
