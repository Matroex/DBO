# Wyścigi sprawdzamy na prawdziwym kodzie, nie na modelu TLA+

Obietnicę „równoległe operacje nie duplikują i nie gubią przedmiotów ani złota” sprawdza `.claude/skills/verify-dbo-races/`: prawdziwe serwisy na jednorazowym PostgreSQL, przeploty wywołań `client.query()` z limitem wywłaszczeń.

Model TLA+ odrzucony: o poprawności decydują blokady wierszy i zachowanie READ COMMITTED w zapytaniach z kilkunastu plików, więc ręczny model rozjeżdżałby się z kodem i nie zobaczyłby nowego zapytania bez blokady.

Skutki: wynik obowiązuje tylko dla wypisanych scenariuszy, par operacji i limitu; pełny przebieg trwa minuty, więc nie jest w CI.
