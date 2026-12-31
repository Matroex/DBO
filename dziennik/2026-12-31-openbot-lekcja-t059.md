# Lekcja T-059: serwer weryfikacyjny z pulą libuv jak w obrazie

Harness: engine-v3/tools/harness.test.mjs, .claude/skills/verify-dbo-engine/scripts/serve.sh
Nauka: ustawienie z obrazu, którego nie widzi uruchomienie bez Dockera, czytamy z Dockerfile, zamiast je przepisywać. Inaczej pomiary i przeglądy w przeglądarce mierzą inny serwer niż produkcyjny (PR 198).

Zrobione: `serve.sh` bierze `UV_THREADPOOL_SIZE` z `engine-v3/Dockerfile` i kończy się błędem, gdy go tam nie ma. Test uruchamia skrypt z podstawionym `node` i porównuje wartość z obrazem.

Zostało: `npm start` z README nadal startuje z domyślną pulą 4.
