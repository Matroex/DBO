# Wyzwanie Wysokiej Wieży

Wejście znajduje się w Północnej części Lasu. Wybierz walkę ręczną albo automatyczną. Oba tryby wymagają poziomu 50 i korzystają z jednego wspólnego wejścia na dzień kalendarzowy w strefie Europe/Warsaw.

- Ręcznie: W lub strzałka w górę przesuwa postać. J wykonuje cios, K wystrzeliwuje falę za 25 KI. Na każdym piętrze pokonaj strażników i dowódcę, a następnie przejdź przez bramę.
- Automatycznie: serwer rozlicza 30 fal na pięciu piętrach. W panelu walki możesz użyć fasolek i odebrać łup zgodnie z zasadami walki PvE.

W obu trybach zwycięstwo daje Skrzynię Wysokiej Wieży. Łup przetrwa odświeżenie strony i można go odebrać po zwolnieniu miejsca w plecaku. Wybranie „Zakończ walkę” kończy podejście i zachowuje już zdobyty łup.

Mechanika ręczna przechowuje stan w PostgreSQL. Serwer ocenia ruch, obrażenia, czas między ciosami, koszt KI i przejście przez ostatnią bramę. Przeglądarka przesyła wyłącznie sterowanie. Tabele łupu `world_dungeon` i `world_dungeon_completion` należą do opublikowanej rewizji zawartości.
