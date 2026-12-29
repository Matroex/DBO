# Płatności: Stripe Checkout, walutę daje tylko webhook

Właściciel gry wybrał 2026-12-29 Stripe do sprzedaży pakietów Zeni. Płacący jest na stronie Stripe (BLIK, karta i inne metody włączone na koncie; gra ich nie wpisuje, bo to, co konto może przyjmować, zależy od formy działalności), więc gra nie dotyka danych kart. Serwer woła API przez `fetch` i sprawdza podpis przez `node:crypto`, bez biblioteki Stripe: to jedno żądanie i jeden HMAC.

- Cenę i liczbę Zeni bierze serwer z opublikowanego pakietu (`zeni_packs`, Panel Twórcy); sprzedaż jest domyślnie wyłączona, a bez kluczy sklep nie pokazuje płatności.
- Zeni dopisuje wyłącznie webhook z podpisem. Adres powrotu niczego nie zmienia.
- Dokładnie raz: `operationId` w `wallet_ledger` to identyfikator zamówienia. Nie czyść wpisów `stripe:zeni`.
- Webhook działa także po wyłączeniu sprzedaży, bo zapłaconym należą się Zeni.
- Zwroty i spory tylko zapisujemy i pokazujemy; Zeni nie odbieramy automatycznie (mogły już zostać wydane). Decyzję podejmuje admin.
