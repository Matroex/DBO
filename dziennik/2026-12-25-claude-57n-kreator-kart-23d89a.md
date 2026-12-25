# [57n] Kreator kart: opisy zdolności, nowa karta, import tylko nowych
Harness: engine-v3/test/cards.test.mjs
Nauka: opis karty musi przejść przez `compileCard`, ten sam parser co w grze; `validateCardRules` odrzuca zapis i publikację ze wskazaniem karty i zdania. Nowe zdanie w opisie wymaga najpierw wzorca w `engine-v3/src/cards/abilities.mjs`. Import listy domyślnie tylko dodaje karty o nowych id.

Zrobione: kolumna „Opis” z podpowiedzią i ściągą wzorców, formularz „Dodaj nową kartę” z ilustracją, import z wyborem „dodaj tylko nowe” (domyślnie) albo „zastąp całą listę” z potwierdzeniem.
Sprawdzone: `npm test`; w przeglądarce import, odrzucenie złego zdania, publikacja, nowa karta w albumie, talii startowej i na stole, zastąpienie listy w szkicu (bez zapisu). Prywatna lista 289 kart przechodzi parser w całości.
Zostało: jedno nierozpoznane zdanie na opublikowanej liście kart blokuje publikację całej treści (nie tylko kart) i przywracanie starszych wersji z takim zdaniem, dopóki opis nie zostanie poprawiony.
