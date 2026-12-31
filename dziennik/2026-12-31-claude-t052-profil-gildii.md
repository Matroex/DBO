# [T-052] Profil gildii po kliknięciu skrótu lub nazwy
Harness: engine-v3/test/guild-profile-db.integration.mjs, engine-v3/test/guild-tab-data.test.mjs
Nauka: `guildTabView` spłaszcza wynik karty tylko o dwa poziomy, a `false` i zagnieżdżone listy trafiają na ekran jako tekst (`[object HTMLParagraphElement]`); warunkowe fragmenty listy rozkładaj przez `...(warunek?[...]:[])`. Każda nowa droga do gildii idzie przez `join` w `guild-invites.mjs`.

Zrobione: profil gildii według rysunku (zastąpił wizytówkę), publiczny opis do 1000 znaków w „Ustawieniach”, miejsce gildii w rankingu, prośby o dołączenie w „Zaproszeniach”, skrót na czacie jest klikalny. Migracja 241.
Decyzje: „obiekty gildii” to 11 budynków planety (bez ulepszeń kwatery). Remis poziomu w rankingu rozstrzyga suma `reward_exp` z wygranych wojen, bo `guild_exp` zawiera też wpłaty i maleje przy awansie. Prośbę do pełnej gildii wolno wysłać, odmawia dopiero przyjęcie.
Sprawdzone: npm test, testy bazy gildii, poczty, czatu i skrzyni postaci, przeglądarka 1366×900 i 375×812 na osobnej bazie.
Oprawa (druga wersja, po uwadze właściciela): profil używa ramek i wierszy z Profilu postaci, tabeli z „Członków”, okna i przycisku z „Nowej wiadomości” i ✕ ze sklepu; nowe ekrany składaj z tych klas, nie z własnych pudełek.
Zostało: GM nie ma narzędzia do usuwania publicznego opisu; prośba nie wysyła raportu przywódcy i nie da się jej cofnąć.
