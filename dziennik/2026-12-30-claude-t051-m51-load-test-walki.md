# [M51] Test obciążenia: odczyty po rozliczeniu i kontrola pracy workera
Harness: engine-v3/test/load-test-fight.test.mjs
Nauka: walki w teście obciążenia dodało już [H1]; narzędzie pomiarowe musi pokazywać, że mierzona praca się odbyła (zabójstwa, rozliczenia workera), bo postacie z siłą 40 i szybkością 5 nie zabiły ani jednego moba.
Zrobione: walczący po rozliczeniu dociąga to, co klient (`battleRefreshPlan`), a wiersz `worker:` liczy rozliczenia porzuconych walk i ostrzega, gdy nie było żadnego. Sprawdzone na lokalnym stosie online (2 CPU silnik, 2 CPU baza), wyniki przed i po są w PR. Z workerem z M49 (porzucone co 5 min) okno 60 s nie obejmuje żadnego rozliczenia i skrypt to ostrzega.
