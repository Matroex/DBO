# Płatności: Stripe Checkout, walutę daje tylko webhook

Właściciel gry wybrał 2026-12-29 Stripe do sprzedaży pakietów Zeni. Płacący jest na stronie Stripe (BLIK, karta i inne metody włączone na koncie; gra ich nie wpisuje, bo to, co konto może przyjmować, zależy od formy działalności), więc gra nie dotyka danych kart. Serwer woła API przez `fetch` i sprawdza podpis przez `node:crypto`, bez biblioteki Stripe: to jedno żądanie i jeden HMAC.

- Cenę i liczbę Zeni bierze serwer z opublikowanego pakietu (`zeni_packs`, Panel Twórcy); sprzedaż jest domyślnie wyłączona, a bez kluczy sklep nie pokazuje płatności.
- Zeni dopisuje wyłącznie webhook z podpisem. Adres powrotu niczego nie zmienia.
- Dokładnie raz: `operationId` w `wallet_ledger` to identyfikator zamówienia. Nie czyść wpisów `stripe:zeni`.
- Webhook działa także po wyłączeniu sprzedaży, bo zapłaconym należą się Zeni.
- Zwroty i spory tylko zapisujemy i pokazujemy; Zeni nie odbieramy automatycznie (mogły już zostać wydane). Decyzję podejmuje admin.

## Klucz testowy i postać w trakcie płatności (T-053, 2026-12-31)

- Poza lokalnym Dockerem klucz inny niż live (`sk_live_`, `rk_live_`) pokazuje pakiety i otwiera płatność tylko kontom `admin`: karta testowa Stripe dawałaby każdemu darmowe Zeni. Zeni kupione na próbę zostają po przejściu na klucz live.
- Sesja Checkout wygasa po 31 minutach (Stripe nie przyjmuje mniej niż 30). Otwarte zamówienie blokuje usunięcie i spakowanie postaci: rozpoczęte najwyżej godzinę (porzucone zwalnia wcześniej zdarzenie `checkout.session.expired`), oczekujące na bank do wyniku.
- Gdy mimo to postaci już nie ma na koncie (webhook spóźniony ponad godzinę, usunięcie konta), Zeni dostaje inna postać płacącego. Bez żadnej postaci zamówienie zostaje w historii jako opłacone i niedostarczone, a webhook odpowiada 503, więc Stripe ponawia; po utworzeniu postaci można też wysłać zdarzenie ponownie z panelu Stripe.
- Odrzucone: blokada na całe życie sesji przy domyślnych 24 godzinach (dzień blokady po porzuconym koszyku) i przenoszenie Zeni bez blokady (kupujący traci je z postacią, którą sam właśnie usuwa albo sprzedaje).

## Ustawienia w panelu Stripe

Testowy i prawdziwy tryb mają osobne klucze, webhooki i sekrety.

1. Klucz tajny (`sk_test_…` na próbę, potem `sk_live_…`) do `STRIPE_SECRET_KEY` w `.env`.
2. Webhook pod adresem `https://<DBO_PUBLIC_HOST>/api/v1/stripe/webhook`, wersja API `2026-12-16.endive`, zdarzenia:
   - `checkout.session.completed`
   - `checkout.session.async_payment_succeeded`
   - `checkout.session.async_payment_failed`
   - `checkout.session.expired`
   - `refund.created`, `refund.updated`, `refund.failed`
   - `charge.dispute.created`, `charge.dispute.updated`, `charge.dispute.closed`, `charge.dispute.funds_withdrawn`, `charge.dispute.funds_reinstated`
3. Sekret podpisu tego webhooka (`whsec_…`) do `STRIPE_WEBHOOK_SECRET`.
4. Metody płatności (karta, BLIK i inne) włączone w ustawieniach konta; gra ich nie wybiera.
