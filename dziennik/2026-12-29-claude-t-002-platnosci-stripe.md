# [T-002] Zakup pakietów Zeni przez Stripe
Harness: docs/adr/0012-platnosci-stripe.md, GLOSSARY.md
Nauka: walutę za pieniądze daje tylko podpisany webhook, raz na zamówienie (`operationId` = id zamówienia). Blokady w kolejności Sklepu Premium: postać, potem portfel.
Zrobione: migracja 225, `src/character/zeni-payments.mjs`, pakiety w Panelu Twórcy (z historią płatności admina), sklep, regulamin i polityka. Sprawdzone: npm test, test bazy płatności (z mutacją każdego zabezpieczenia), przeglądarka na komputerze i telefonie. Nie sprawdzone: prawdziwe konto Stripe. Zostało: właściciel przegląda treść regulaminu i ceny, ustawia klucze i webhook.
