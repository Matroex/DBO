import test from 'node:test';
import assert from 'node:assert/strict';
import {abilityRows} from '../public/card-text.mjs';

const texts=text=>abilityRows(text).map(row=>row.text);

test('every ability gets its own row, a condition stays with it and keywords have full names',()=>{
 assert.deepEqual(texts('DB, SL, +500 po każdej wygranej walce'),['Slayer','Ten wojownik ma +500 po każdej wygranej walce.','Double Breaker']);
 assert.deepEqual(texts('SA, gdy masz Testowy'),['Ten wojownik ma Speed Attacker, gdy masz Testowy.']);
 assert.deepEqual(texts('B, gdy zakręcony, przeciwnik musi atakować jego'),['Blocker','Gdy ten wojownik jest zakręcony, przeciwnik musi atakować jego.']);
 assert.deepEqual(texts('NG, nie blokuje'),['Ten wojownik nie może atakować graczy.','Ten wojownik nie może blokować.']);
 assert.deepEqual(texts('wejście: zniszcz wojownika z B'),['Kiedy wkładasz tego wojownika na pole, zniszcz wojownika z Blockerem.']);
 assert.deepEqual(texts(''),[]);
});

test('Shield Trigger, evolution and Blocker come first and only those two keywords have icons',()=>{
 const rows=abilityRows('EW: Testowy; TB, B, przy ataku: dobierz kartę');
 assert.deepEqual(rows.map(row=>row.icon??''),['','B','','']);
 assert.equal(rows[0].evolves,'Testowy');
 assert.equal(rows.at(-1).text,'Triple Breaker');
 assert.deepEqual(abilityRows('Charger; zakręć wojownika').map(row=>row.text),['Zakręć wojownika.','Charger']);
 assert.deepEqual(abilityRows('ST. dobierz 2').map(row=>row.icon??''),['ST','']);
});

test('keywords are explained, alone or inside a sentence',()=>{
 const [blocker,attack,spell,plain]=abilityRows('B; PA+3000; Twój wojownik ma SL i jest niszczony na końcu tury; dobierz kartę');
 assert.match(blocker.hint,/^Kiedy atakuje wojownik przeciwnika/);
 assert.equal(attack.hint,'Kiedy atakuje, ten wojownik ma +3000 siły.');
 assert.match(spell.hint,/^Slayer: /);
 assert.equal(plain.hint,'');
 const [boost]=abilityRows('Twój wojownik ma PA+4000 w tej turze');
 assert.equal(boost.text,'Twój wojownik ma Power Attacker +4000 w tej turze.');
 assert.equal(boost.hint,'Power Attacker: kiedy atakuje, ma +4000 siły.');
});

// Żaden skrót z opisów w repo (dane testowe silnika) nie może dotrzeć na kartę.
test('no abbreviation is left on a card',()=>{
 for(const text of ['ST, B','EW: Testowy; TB, NB','bazowa; DB, SA, wejście: zniszcz wojownika z B o sile do 3000','zgon: wraca na rękę','Twoje Demony mają SA; mają B'])
  for(const row of texts(text))assert.doesNotMatch(row,/(?<![\p{L}])(?:B|SA|DB|TB|SL|ST|NG|NB|EW|PA)(?![\p{L}])/u,row);
});
