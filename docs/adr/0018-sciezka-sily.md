# 0018. Ścieżka Siły w drzewku Odrodzenia

Status: przyjęte (T-012); punkty „Interpretacja” czekają na potwierdzenie właściciela.

## Decyzja

16 węzłów Siły działa na tym samym mechanizmie co ADR 0016 i 0017: efekty w `content/rebirth-rules.mjs` i `domain/ki-tree.ts`, podpięte w silniku turowym (pojedynek, PvP, turnieje) i na mapie (mapa, wieże, bossy grupowi). Wartości węzłów i reguły (`kiRules`) edytuje się w kreatorze; migracja 235 publikuje je nową rewizją zasad. Bierne efekty losowane są raz na początku walki (na mapie: jedna walka z mapy albo całe przejście wieży). Wyłącznik automatycznych umiejętności obejmuje też Miażdżący Cios, Przytłoczenie i Szał.

## Interpretacja

- Miażdżący Cios zajmuje turę, nie zadaje obrażeń, obniża obronę celu o 50% do końca walki; raz na cel. Działa też na World Bossy.
- Przytłoczenie zajmuje turę i zabiera wrogowi całe 5 tur; ignoruje odporność na ogłuszenie. World Bossy są odporne (ten sam przełącznik co Dezintegracja).
- Na boskiej formie blokującej Miażdżący Cios i Przytłoczenie chybiają.
- Szał: 4 tury przeciwnika (odpowiedź właściciela ma pierwszeństwo przed „trwa 5 tur” z opisu). Na mapie odpala się sam dopiero poniżej 50% HP (do zmiany w kreatorze). Próg nie podnosi HP, które już jest niżej.
- Słaby Punkt: losowanie przy każdym trafieniu, rana rośnie liniowo (% obrażeń bez rany, bez procentu składanego). Gracz widzi 20% / 30%, osobno ustawiane od losowania 2/11 i 3/11.
- Zdrowie za przewagę siły: w pojedynku dodaje HP, na mapie działa jako równoważne zmniejszenie obrażeń (pula HP bez zmian).
- Podwójne Uderzenie: jeden dodatkowy zwykły atak, losowany raz na walkę.
- Furia i Przypływ Mocy dodają procent od statystyk bazowych. Porównania „siła vs wytrzymałość i inteligencja” biorą statystyki ze startu walki; na mapie siła wroga jest osłabiana jak jego atak.
- Trzeci Cios liczy każdy trafiony atak na dany cel, bierze pozostałe HP, pomija redukcje, ale nie tarcze. Działa na World Bossy.
- Dobicie działa też na bossy, pomija tarcze, blokują je Szał i ochrona PvP; obrażenia zapisuje się dobijającemu.

## Siła ścieżki (symulacja `tools/tree-sim.mjs`, 2000 walk)

Procent wygranych z przeciwnikiem równym / silniejszym o 25% / o 50%, poziom węzłów 10.

| Ścieżka | bez technik | z techniką w 4. turze |
| --- | --- | --- |
| brak drzewka | 48 / 2 / 0 | 50 / 0 / 0 |
| Siła | 100 / 78 / 43 | 86 / 59 / 32 |
| Wytrzymałość | 97 / 76 / 41 | 87 / 68 / 38 |
| Energia KI | 92 / 29 / 4 | 100 / 6 / 5 |

Prosto: pełna Siła jest mniej więcej tak mocna jak pełna Wytrzymałość i dużo lepsza od KI przeciw silniejszym. W starciu bezpośrednim przegrywa z Wytrzymałością (Siła wygrywa 18–27%).

Do decyzji właściciela (liczb nie zmieniono): sam węzeł Gniew na poziomie 10 daje 100 / 95 / 72, czyli więcej niż reszta ścieżki (+5% obrażeń za każdy 1% straconego HP). Miażdżący Cios i Przytłoczenie w równej walce same obniżają wynik (42–43%), bo zabierają turę. Koszty KI umiejętności to 6000–15000 punktów, więc postać z małą pulą KI ich nie użyje.
