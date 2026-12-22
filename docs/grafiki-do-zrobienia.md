# Grafiki do zrobienia (dla ChatGPT)

Stan na 2026-12-22, gałąź `Enginev3`. Ścieżki są od katalogu głównego repo. Styl jak w pozostałych grafikach gry.

Zasady:

- Podmiana zaślepki: ta sama ścieżka i nazwa pliku, nic w kodzie nie trzeba zmieniać.
- Jeśli obok PNG leży kopia `NAZWA.png.webp`, trzeba ją wygenerować od nowa albo usunąć, bo przeglądarka dostaje ją zamiast PNG.
- Ikony przedmiotów: PNG 512×512, przezroczyste tło, czytelne w kratce ekwipunku.

## 1. World Bossy: postacie na mapie i karcie (5, zaślepki, wszystkie takie same)

WebP 256×256, przezroczyste tło.

| Plik | Boss |
|---|---|
| `assets/ui/moby/szatan-serduszko.webp` | Szatan Serduszko |
| `assets/ui/moby/ksiaze-saiyan-vegeta.webp` | Książę Saiyan Vegeta |
| `assets/ui/moby/freezer.webp` | Freezer |
| `assets/ui/moby/komorczak.webp` | Komórczak |
| `assets/ui/moby/buu.webp` | Buu |

## 2. Esencje World Bossów (5, kopie Białej Esencji)

| Plik | Przedmiot |
|---|---|
| `assets/items/esencja-boss-szatan.png` | Esencja Szatana Serduszko |
| `assets/items/esencja-boss-vegeta.png` | Esencja Vegety |
| `assets/items/esencja-boss-freezer.png` | Esencja Freezera |
| `assets/items/esencja-boss-komorczak.png` | Esencja Komórczaka |
| `assets/items/esencja-boss-buu.png` | Esencja Buu |

## 3. Znaki i narzędzia do znaków (21, małe zaślepki 64×64)

Jedna grafika na rodzaj znaku, wspólna dla poziomów +0…+5.

| Plik | Przedmiot |
|---|---|
| `assets/items/oczyszczacz-ekwipunku.png` | Oczyszczacz ekwipunku |
| `assets/items/sakwa-znakow.png` | Sakwa znaków |
| `assets/items/szczatki-znakow.png` | Szczątki znaków |
| `assets/items/zaciagniecie-energii.png` | Zaciągnięcie energii |
| `assets/items/znak-aniol.png` | Znak Szkoły Anioła |
| `assets/items/znak-egzekucyjny.png` | Znak Egzekucyjny |
| `assets/items/znak-inteligencja.png` | Znak Wzmocnienia Inteligencji |
| `assets/items/znak-kaio.png` | Znak Szkoły Kaio |
| `assets/items/znak-ki.png` | Znak Wzmocnienia KI |
| `assets/items/znak-kruk.png` | Znak Szkoły Kruka |
| `assets/items/znak-ochrona.png` | Znak Ochrony |
| `assets/items/znak-ostateczna-ochrona.png` | Znak Ostatecznej ochrony |
| `assets/items/znak-sila.png` | Znak Wzmocnienia Siły |
| `assets/items/znak-strategia.png` | Znak Ostatecznej strategii |
| `assets/items/znak-szybkosc.png` | Znak Wzmocnienia Szybkości |
| `assets/items/znak-wszechstronnosc.png` | Znak Wszechstronności |
| `assets/items/znak-wytrzymalosc.png` | Znak Wzmocnienia Wytrzymałości |
| `assets/items/znak-zaswiaty.png` | Znak Szkoły Mistrza Zaświatów |
| `assets/items/znak-zniszczenie.png` | Znak Szkoły Zniszczenia |
| `assets/items/znak-zniszczony.png` | Zniszczony znak (ślad po nieudanym wkładaniu, pokazywany w slocie) |
| `assets/items/znak-zolw.png` | Znak Szkoły Żółwia |

## 4. Łowienie (23 przedmiotów bez żadnej grafiki)

Te przedmioty nie mają pola `image`, więc sam plik nie wystarczy. Pliki: `assets/items/<id>.png`, plus nowa migracja (następny wolny numer, na wzór `186_mythic_pvp.sql`: nowa opublikowana rewizja i otwarte szkice), która ustawia `image` tym przedmiotom.
Wędka stoi w trzech kratkach w pionie, więc jej grafika ma być wysoka (proporcje około 1:3).

| id | Nazwa |
|---|---|
| `malz` | Małż |
| `osci` | Ości |
| `perla` | Perła |
| `perla-bogow` | Perła bogów |
| `perla-smoka` | Perła smoka |
| `perla-zniszczenia` | Perła zniszczenia |
| `przyneta-drobne-ryby` | Drobne ryby |
| `przyneta-kukurydza` | Kukurydza |
| `przyneta-mieszanka` | Mieszanka |
| `przyneta-robaki` | Robaki |
| `ryba-karp` | Karp |
| `ryba-pstrag` | Pstrąg |
| `ryba-sum` | Sum |
| `ryba-szczupak` | Szczupak |
| `smazona-karp` | Smażony karp |
| `smazona-pstrag` | Smażony pstrąg |
| `smazona-sum` | Smażony sum |
| `smazona-szczupak` | Smażony szczupak |
| `wedka` | Wędka |
| `zabita-karp` | Zabity karp |
| `zabita-pstrag` | Zabity pstrąg |
| `zabita-sum` | Zabity sum |
| `zabita-szczupak` | Zabity szczupak |

## 5. Wieża Mocy: scena (teraz narysowana samym CSS)

Makieta: `docs/design/wieza-mocy.webp`. Potrzebne: góra z wieżą (tło sceny, obszar około 360×420) i Strażnik Wieży Mocy (mała postać spadająca po pokonaniu).
Podpięcie: `.ptower-scene`, `.ptower-mountain`, `.ptower-tower`, `.ptower-guard` w `engine-v3/public/power-tower.css`; scena w `engine-v3/public/power-tower-panel.mjs`. Postać gracza musi dalej wspinać się po grafice zgodnie z postępem, a plik trzeba dodać do listy serwowanych w `engine-v3/src/server.mjs`.

## Po zrobieniu

Testy (`npm test`), przebudowa lokalnej gry, wpis w `DZIENNIK.md`. Serwera online nie aktualizować.
