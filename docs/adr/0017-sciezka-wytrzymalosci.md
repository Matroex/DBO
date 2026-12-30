# 0017. Ścieżka Wytrzymałości

Data: 2026-12-30. Status: przyjęte (opis i odpowiedzi właściciela, T-011); punkty „interpretacja” czekają na potwierdzenie. Rozszerza 0016.

## Decyzja

- Te same poziomy, `kiTree` i oba silniki co w 0016. Pole stanu nadal nazywa się `kiTree`, choć trzyma też efekty Wytrzymałości (trwające walki mają je zapisane pod tą nazwą).
- Umiejętności `wave`, `regen`, `charge` to ruchy układu `tree:…`; kolejność na mapie ustawia `tree.kiRules.endSkill1..3`. Wyłącznik samoczynnych umiejętności obejmuje także je.
- Koszty KI są takie, jak w opisie właściciela (4000 / 10 000 / 6000). Postać z mniejszym maksimum KI nie użyje umiejętności.
- Obrażenia odbite (węzeł 6) i oddane po Drugim Oddechu (węzeł 13) nie odbijają się dalej; cios, który powala, nie odbija i nie uruchamia Drugiego Oddechu.

## Interpretacja

- Węzeł 4: „+1% za poziom” to szansa trafienia; obrażenia to stały 1% wytrzymałości co turę (do zmiany w kreatorze). Maksimum szansy 11% (1. poziom = baza + przyrost, jak przy KI).
- Bierne zmieniają statystyki w walce, nie pule HP i KI. Wyjątek: węzeł 9 („życie”) mnoży HP w pojedynku, a na mapie zmniejsza obrażenia w tym samym stosunku. Jego przewaga liczy się do `extra` (100%).
- Węzeł 7 przenosi w wytrzymałość część własnej siły, szybkości, inteligencji i KI.
- Węzły 9 i 11 porównują wytrzymałość ze startu walki (po węźle 12, przed węzłami 5 i 7).
- Węzeł 10: w pojedynku działa, gdy HP nie jest pełne; samoczynnie na mapie dopiero, gdy brakuje co najmniej tyle HP, ile leczy.
- Węzeł 16: przelicznik obrony na atak 100% + 0,1 p.p. na poziom, czas 5 tur (`extra`).
- Węzeł 15: co każde 10% straconego HP (`extra`). Węzeł 13: próg 5% HP (`extra`).
- Na mapie odbite i oddane obrażenia spadają na pierwszego żywego przeciwnika na początku tury gracza. „Raz na walkę” to jedna walka na mapie albo całe przejście wieży.

## Siła ścieżki

`node tools/tree-sim.mjs` (w `engine-v3/`, po `npm run build`) porównuje dwie takie same postacie w pojedynku. Ścieżka Wytrzymałości na 10. poziomach wygrywa z taką samą postacią bez drzewka w 88–97% walk, a z przeciwnikiem o 25% silniejszym w około 3 walkach na 4. Większość siły daje węzeł 15 (Furia Rannego); węzeł 4 (Fala) w pojedynku równych postaci bardziej szkodzi, niż pomaga, bo zabiera turę. Liczb nie zmieniamy bez decyzji właściciela.
