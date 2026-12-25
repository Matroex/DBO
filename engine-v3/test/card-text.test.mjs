import test from 'node:test';
import assert from 'node:assert/strict';
import {abilityRows} from '../public/card-text.mjs';

const texts=text=>abilityRows(text).map(row=>row.text);

test('every ability gets its own row, a condition stays with it and keywords have full names',()=>{
 assert.deepEqual(texts('DB, SL, +500 po każdej wygranej walce'),['Slayer','Ten wojownik ma +500 po każdej wygranej walce.','Double Breaker']);
 assert.deepEqual(texts('SA, gdy masz Testowy'),['Ten wojownik ma Speed Attacker, gdy masz Testowy.']);
 assert.deepEqual(texts('B, gdy zakręcony, przeciwnik musi atakować jego'),['Blocker','Gdy ten wojownik jest zakręcony, przeciwnik musi atakować jego.']);
 assert.deepEqual(texts('NG, nie blokuje'),['Ten wojownik nie może atakować graczy.','Ten wojownik nie może blokować.']);
 assert.deepEqual(texts('wejście: zniszcz wojownika z B'),['Kiedy wkładasz tego wojownika na pole, zniszcz jednego z wojowników przeciwnika z umiejętnością Blocker.']);
 assert.deepEqual(texts(''),[]);
});

test('Shield Trigger, evolution and Blocker come first and only those two keywords have icons',()=>{
 const rows=abilityRows('EW: Testowy; TB, B, przy ataku: dobierz kartę');
 assert.deepEqual(rows.map(row=>row.icon??''),['','B','','']);
 assert.equal(rows[0].evolves,'Testowy');
 assert.equal(rows.at(-1).text,'Triple Breaker');
 assert.deepEqual(abilityRows('Charger; zakręć wojownika').map(row=>row.text),['Zakręć jednego z wojowników przeciwnika.','Charger']);
 assert.deepEqual(abilityRows('ST. dobierz 2').map(row=>row.icon??''),['ST','']);
});

test('keywords are explained, alone or inside a sentence',()=>{
 const [blocker,attack,spell,plain]=abilityRows('B; PA+3000; Twój wojownik ma SL i jest niszczony na końcu tury; dobierz kartę');
 assert.match(blocker.hint,/^Kiedy atakuje wojownik przeciwnika/);
 assert.equal(attack.hint,'Kiedy atakuje, ten wojownik ma +3000 siły.');
 assert.match(spell.hint,/^Slayer: /);
 assert.equal(plain.hint,'');
 const [boost]=abilityRows('Twój wojownik ma PA+4000 w tej turze');
 assert.equal(boost.text,'Jeden z Twoich wojowników ma Power Attacker +4000 w tej turze.');
 assert.equal(boost.hint,'Power Attacker: kiedy atakuje, ma +4000 siły.');
});

// Żaden skrót z opisów w repo (dane testowe silnika) nie może dotrzeć na kartę.
test('no abbreviation is left on a card',()=>{
 for(const text of ['ST, B','EW: Testowy; TB, NB','bazowa; DB, SA, wejście: zniszcz wojownika z B o sile do 9500','zgon: wraca na rękę','Twoje Demony mają SA; mają B'])
  for(const row of texts(text))assert.doesNotMatch(row,/(?<![\p{L}])(?:B|SA|DB|TB|SL|ST|NG|NB|EW|PA)(?![\p{L}])/u,row);
});

test('effect sentences read like Duel Masters and say who chooses',()=>{
 const one=text=>texts(text).join(' ');
 assert.equal(one('dobierz 7'),'Dobierz 7 kart.');
 assert.equal(one('ST. poszukaj w talii karty o koszcie do 9 i weź na rękę'),'Shield Trigger Przeszukaj swoją talię. Możesz wziąć z niej na rękę kartę o koszcie 9 lub mniejszym. Potem potasuj talię.');
 assert.equal(one('przeciwnik odrzuca 6 kart'),'Przeciwnik odrzuca 6 kart ze swojej ręki.');
 assert.equal(one('karta z many na rękę; dobierz 23'),'Zwróć kartę ze swojej many na rękę. Dobierz 23 karty.');
 assert.match(one('wejście: wybierz jedno: dobierz 7, 4 karty z cmentarza na rękę albo 9 karty z talii do many'),/wybierz jedno: dobierz 7 kart albo zwróć 4 karty .+ albo włóż 9 kart z wierzchu talii/);
});

// Liczba z opisu jest napisem: jedynka musi dać „1 kartę”, nie „1 kart”.
test('a count of one reads as one',()=>{
 const one=text=>texts(text).join(' ');
 assert.equal(one('dobierz 1, odrzuć 1'),'Dobierz 1 kartę. Potem odrzuć 1 kartę ze swojej ręki.');
 assert.equal(one('zakręć 1 wojownika'),'Zakręć jednego z wojowników przeciwnika.');
 assert.equal(one('obejrzyj 9 karty z talii, weź 1'),'Obejrzyj 9 kart z wierzchu talii. Weź 1 kartę na rękę, a resztę włóż na spód talii.');
 assert.equal(one('1 karta z talii do many'),'Włóż 1 kartę z wierzchu talii do swojej many.');
});
