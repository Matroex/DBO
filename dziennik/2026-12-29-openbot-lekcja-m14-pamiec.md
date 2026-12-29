# [M14] Pamięć podręczna rankingu areny ma test współbieżności i błędu

Harness: engine-v3/test/arena-ranking-db.integration.mjs, AGENTS.md

Test łapie teraz dwie mutacje, które wcześniej przechodziły: wymuszony odczyt po nowej lub przemianowanej postaci omijający pamięć oraz błąd starszego, wciąż trwającego odczytu usuwający z pamięci nowszy. Wzorzec miejsc nadal jest pełnym zapytaniem SQL z remisami i polskimi znakami.

Nauka: Pamięć podręczna w procesie ma test na współbieżne żądania, błąd odczytu i TTL, a jej wynik porównuj z SQL, nie z poprzednią wersją kodu. Pełny odczyt wypada też po nowej lub przemianowanej postaci w widoku, nie tylko raz na 30 s. Pamięć jest osobna w każdym procesie.

Zostało (świadome, nieblokujące): błąd wspólnego odczytu odrzuca wszystkie czekające żądania, następne działa. Po własnej wygranej i wylosowaniu przeciwników miejsce może wrócić do poprzedniego na maks. 30 s, tak jak przy cudzych walkach.
