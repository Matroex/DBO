# 0019. Ścieżka Szybkości w drzewku Odrodzenia

Status: przyjęte (T-013); punkty „Interpretacja” czekają na potwierdzenie właściciela.

## Decyzja

16 węzłów Szybkości działa na tym samym mechanizmie co ADR 0016–0018: efekty w `content/rebirth-rules.mjs` i `domain/ki-tree.ts`, podpięte w silniku turowym (pojedynek, PvP, turnieje) i na mapie (mapa, wieże, bossy grupowi). Wartości edytuje się w kreatorze; migracja 236 publikuje je nową rewizją zasad. Wyłącznik automatycznych umiejętności obejmuje też Błyskawiczny Cios, Dezorientację i Nienaganny Unik.

## Interpretacja

- Błyskawiczny Cios: bezpośrednie obrażenia (jak Porażenie KI), pomija obronę i unik, zawsze wchodzi. Na 10. poziomie 550 + 80% szybkości.
- Kontra i Błyskawiczna Odpowiedź: ciosy przez pancerz, bez uniku i krytyka, nie wywołują kolejnych kontr, nie działają w ogłuszeniu; blokują je Nienaganny Unik, ochrona PvP i boska forma atakującego. Na mapie trafiają w następnej turze postaci (jak Odbicie) i widać je w przebiegu walki jako „Technika”.
- Pęd Siły: 100% przewagi szybkości + 5 pkt na poziom (maks. 150%) dodane do siły i KI.
- Unik w Ostatniej Chwili: nieudany unik z szybkości losuje się drugi raz, gdy szansa wynosi co najmniej 90% − 4 pkt na poziom (50% na 10.).
- Wiatr w Nogach: przewaga szybkości liczona najwyżej do 100% (do zmiany w kreatorze); „pozostałe statystyki” to siła, wytrzymałość, inteligencja i KI.
- Seria Ciosów: co 5. zwykły atak (nie technika i nie dodatkowy cios) to N pełnych ciosów (12 na 10. poziomie), każdy z osobnym unikiem, więc broniący się z kontrą może odpowiedzieć po każdym uniku.
- Dezorientacja: jak Przytłoczenie (ignoruje odporność na ogłuszenie); World Bossy są odporne.
- Przytłaczające Tempo: −(10 + poziom)% statystyk wroga (bez HP) i jego procentowych bonusów, też tempa ataku na mapie i w wieżach; działa na bossy i World Bossy. Porównania przewagi (węzły 6 i 8) biorą statystyki ze startu walki.
- Nienaganny Unik: 10–20% to szansa rzucenia umiejętności; po udanym rzucie przez 4 tury wroga chybia wszystko, także ataki nieuchronne. Inne możliwe czytanie: szansa osobno na każdy cios w ciągu 4 tur. Unik z przycisku w ręcznej wieży nie liczy się jako „udany unik”.
- Nienaganny Unik chroni także przed Dobiciem (Siła, węzeł 13) w pojedynku i PvP (decyzja właściciela). Na mapie Dobicie działa tylko postaci na potwory, a potwory nie mają Nienagannego Uniku, więc nie ma tam czego chronić. Obrażeń oddawanych przez formę ta decyzja nie obejmuje.

## Siła ścieżki (symulacja `tools/tree-sim.mjs`, 2000 walk)

Procent wygranych z przeciwnikiem równym / silniejszym o 25% / o 50%.

| Ścieżka, poziom 10 | bez technik | z techniką w 4. turze |
| --- | --- | --- |
| brak drzewka | 48 / 2 / 0 | 50 / 0 / 0 |
| Szybkość | 100 / 64 / 29 | 100 / 65 / 33 |
| Siła | 100 / 78 / 43 | 86 / 59 / 32 |
| Wytrzymałość | 97 / 76 / 41 | 87 / 68 / 38 |
| Energia KI | 92 / 29 / 4 | 100 / 6 / 5 |

Szybkość na niższych poziomach (2 / 4 / 6): 97 / 32 / 4, 98 / 40 / 10, 99 / 50 / 19. W starciu bezpośrednim: z Siłą wygrywa 37% (52% z techniką), z Wytrzymałością 51% (54%), z KI 86% (95%).

Prosto:

- Przy równej szybkości pełna Szybkość jest trochę słabsza od Siły i Wytrzymałości, a dużo lepsza od KI.
- Gdy postać jest sama z siebie szybsza (1,5×, 2×, 3×), bez drzewka wygrywa 69 / 85 / 97% walk, z pełną ścieżką 100%.
- Seria Ciosów sama podnosi wynik z 48% do 78% w równej walce. Przy 1,5× szybkości daje 95%.
- Kontry w równej walce same nie dają nic (48%), bo potrzebują uników, a te biorą się z przewagi szybkości. Przy 1,5× szybkości same dają 92%. W pełnej ścieżce to 15% obrażeń przy równej i 21% przy 2× szybkości.
- Najmocniejsze pojedyncze węzły: Przytłaczające Tempo (95 / 35 / 2) i Błyskawiczny Cios (88 / 12 / 0).

Do decyzji właściciela (liczb nie zmieniono): czy 100% wygranych przy każdej wyraźnej przewadze szybkości jest w porządku i czy Tempo nie jest za mocne.
