# 0020. Ścieżka Inteligencji w drzewku Odrodzenia

Status: przyjęte (T-014); punkty „Interpretacja” czekają na potwierdzenie właściciela.

## Decyzja

16 węzłów Inteligencji działa na tym samym mechanizmie co ADR 0016–0019: efekty w `content/rebirth-rules.mjs` i `domain/ki-tree.ts`, podpięte w silniku turowym (pojedynek, PvP, turnieje) i na mapie (mapa, wieże, bossy grupowi). Wartości edytuje się w kreatorze; migracja 237 publikuje je nową rewizją zasad. Bierne liczą się raz na początku walki. Wyłącznik automatycznych umiejętności obejmuje też Obróconą Siłę, Dumną Postawę i Paraliż.

Decyzja właściciela: Nienaganny Unik (Szybkość, węzeł 16) omija też ciosy nieuchronne oraz obrażenia oddawane przez formę. Obejmuje to każde oddanie obrażeń w walce turowej: uwolnienie formy, skumulowaną kontrę, odbicie, Drugi Oddech, Ostatnią Myśl i Obróconą Siłę. Obrażenia okresowe (krwawienie, fala, dezintegracja) przechodzą.

## Interpretacja

- Mistrz Bonusów i Pojedynek Umysłów: punkty procentowe dodawane lub odejmowane od bonusów większych od zera (np. krytyk 50% → 49%). Losowania przed walką i specjalne rzuty PvP się nie zmieniają. Redukcje obrażeń należą do broniącego, więc to jego węzły je zmieniają.
- „Sam na sam”: nie działa w walkach gildyjnych oddziałów i na bossach grupowych. Grupa potworów na mapie liczy się jako walka sam na sam.
- Obrócona Siła: potrzeba co najmniej 10% przewagi, najwyżej 10 ataków (do zmiany w kreatorze). Liczy się każdy atak wroga, też chybiony; na mapie każdy pocisk techniki osobno. Obrażenia wracają do atakującego, na mapie do pierwszego żywego wroga.
- Pierwszy Ruch: przewaga liczona najwyżej do 100% (do zmiany w kreatorze). Gdy obie strony mają węzeł, zaczyna mądrzejsza, przy remisie szybsza.
- Przechwycenie: obejmuje technikę, umiejętności drzewka (z parametrami węzła wroga), obronę, ogłuszenie, krwawienie i atak KI. Nie obejmuje przemian i zbierania mocy. Trzymany jest jeden ruch naraz. Ten, komu go przerwano, traci turę i koszt. Na mapie da się przechwycić tylko techniki bossów Wieży Mocy.
- Dumna Postawa: ogłuszenie ignoruje odporność; World Boss dostaje obrażenia, ale nie traci tury.
- Czytanie Ruchów: nie dotyczy ataków nieuchronnych ani obrażeń okresowych.
- Ostatnia Myśl: odbija wartość śmiertelnego ciosu, raz na walkę, i działa przed Dobiciem.
- Paraliż: na bossie grupowym (wspólne HP) nie zabiera HP, ale boss bije sparaliżowanego słabiej (do tego boss grupowy liczy osłabienie ataku z tury; cukierek na niego nie działa, więc innego źródła nie ma). Na mapie cięcie HP to obrażenia z obecnego HP, więc regeneracja bossa może je odrobić. KI obniża się przez ostateczne obrażenia ataku.
- Poprawiony błąd z T-013: Przytłaczające Tempo osłabiało też redukcje obrażeń swojego właściciela. Teraz osłabia tylko bonusy wroga.

## Siła ścieżki (symulacja `tools/tree-sim.mjs`, 2000 walk)

Procent wygranych z przeciwnikiem równym / silniejszym o 25% / o 50%, poziom 10, bez technik.

| Ścieżka | wynik |
| --- | --- |
| brak drzewka | 48 / 2 / 0 |
| Inteligencja | 100 / 100 / 100 |
| Szybkość | 100 / 64 / 29 |
| Siła | 100 / 78 / 43 |
| Wytrzymałość | 97 / 76 / 41 |
| Energia KI | 92 / 29 / 4 |

Prosto:

- Inteligencja jest dużo mocniejsza od pozostałych ścieżek. W starciu bezpośrednim (obie na poziomie 10, równe statystyki) wygrywa z nimi 95–100% walk.
- Powodem jest Paraliż. Sam, bez reszty ścieżki, już od pierwszego zakupu (poziom 0 węzła, −50%) wygrywa 73% walk z przeciwnikiem o 50% silniejszym. Na poziomie 2: 88%, od poziomu 6: 100%. Przeciwnika dwa razy silniejszego pokonuje w 83% walk na poziomie 10. Trzy razy silniejszego prawie nigdy (2%).
- Powód: −50% do −70% ataku, obrony, HP i KI naraz i na całą walkę to kilkukrotne osłabienie. Umiejętność zawsze wchodzi (poza boską formą, ochroną PvP, Nienagannym Unikiem i Czytaniem Ruchów).
- Bez Paraliżu ścieżka nadal jest mocna, gdy postać jest mądrzejsza: 2× inteligencji przeciw o 50% silniejszemu to 90% wygranych.
- Węzły przewagi inteligencji nic nie dają przy równej inteligencji.

Do decyzji właściciela (liczb nie zmieniono): czy Paraliż ma być tak mocny, zwłaszcza w PvP i na World Bossach. Wszystkie jego liczby są w kreatorze (siła, przyrost, koszt, odnowienie).
