# 0022. Zakładki plecaka na materiały i przesyłki bez terminu

Data: 2026-12-30. Status: przyjęte.

## Decyzja

- Plecak ma dokładnie 360 pól (`bagSize`). Pola 0–179 przyjmują wszystko poza materiałami, 180–359 tylko materiały. Materiał to to, co pokazuje filtr „Materiały” (`isMaterialItem` w `src/client/inventory-view.mjs`, ta sama reguła dla serwera i przeglądarki). Magazyn i kapsuła nie mają podziału.
- Akcja gracza, która nie ma miejsca w swojej części, jest odrzucana w całości (`Inventory full`), więc nic nie zostaje pobrane.
- Nagroda, której gracz nie potwierdza oknem (turniej, grupowy boss, Wieża Mocy, etap zadania zaliczony łupem lub minigrą), idzie przez `grantOrMail`: przy pełnej części przychodzi pocztą.
- Przesyłka z takiej nagrody i z migracji zakładek ma `expires_at='infinity'` i nie da się jej skasować przed odebraniem. Turniej wcześniej wysyłał skrzynkę z terminem 14 dni, czyli mógł ją zgubić.

## Dlaczego

Pojemność 6000 przy sześciu widocznych zakładkach chowała przedmioty poza interfejsem. Po zmniejszeniu do 360 „brak miejsca” przestaje być teorią, więc każda droga musi mieć określone zachowanie, a żaden przedmiot nie może zniknąć z upływem czasu.

## Skutki

- Nowa droga przyznawania przedmiotu używa `grantItem` (akcja gracza) albo `grantOrMail` (bez okna). Własny `INSERT` do `inventory_items` musi brać pole z `nextBagCell`.
- Porządkowanie plecaka (`planRestack`) przenosi rzecz z niewłaściwej części, gdy jest tam miejsce (np. po zmianie kategorii w kreatorze). Gdy nie ma, zostawia ją, bo odczyt ekwipunku nie może paść.
