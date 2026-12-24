# Osobne limity auth dla scrypt i dla poczty

Status: przyjęte (2026-12-24, PR 61)

Globalny limit 4 operacji auth chroni procesor i pamięć przy scrypt, więc nie obejmuje czekania na zewnętrzną usługę. Wysyłka trwa do 10 s i cztery takie żądania odcinały wszystkim logowanie.

## Decyzja

- Slot scrypt jest zwalniany przed wysyłką poczty.
- Wysyłki, na które czeka żądanie (rejestracja z e-mailem, `/auth/email`), mają własny limit 16 na serwer. Miejsce w puli zajmuje `sendLink` dopiero, gdy mail ma wyjść (świeży link go nie potrzebuje). Pełny limit działa jak błąd poczty: nowy link nie powstaje, stary zostaje, w logu jest `mail_pool_full`.
- `/auth/password/forgot` nie korzysta z tej puli. Zajętość wspólnej puli pokazywałaby z zewnątrz, czy adres ma konto.

## Skutki

- Wysyłki z `forgot` nie mają globalnego limitu współbieżności; ograniczają je limit żądań na IP i jeden link na 2 minuty na konto. Jeśli dostaną własny limit, to osobny od puli 16.
- Pilnują tego testy w `engine-v3/test/auth-session.test.mjs`.
