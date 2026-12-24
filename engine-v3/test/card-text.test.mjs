import test from 'node:test';
import assert from 'node:assert/strict';
import {abilityRows} from '../public/card-text.mjs';

const texts=text=>abilityRows(text).map(row=>row.text);

test('every ability gets its own row and a condition stays with its ability',()=>{
 assert.deepEqual(texts('DB, SL, +500 po każdej wygranej walce'),['DB','SL','+500 po każdej wygranej walce']);
 assert.deepEqual(texts('EW: Testowy; TB, przy ataku: dobierz kartę'),['EW: Testowy','TB','przy ataku: dobierz kartę']);
 assert.deepEqual(texts('SA, gdy masz Testowy'),['SA, gdy masz Testowy']);
 assert.deepEqual(texts('B, gdy zakręcony, przeciwnik musi atakować jego'),['B','gdy zakręcony, przeciwnik musi atakować jego']);
 assert.deepEqual(texts('ST. dobierz 2, odrzuć 1; Charger'),['ST','dobierz 2, odrzuć 1','Charger']);
 assert.deepEqual(texts(''),[]);
});

test('abbreviations are explained, alone or inside a sentence',()=>{
 const [blocker,attack,spell,plain]=abilityRows('B; PA+3000; Twój wojownik ma SL i jest niszczony na końcu tury; dobierz kartę');
 assert.match(blocker.hint,/^bloker/);
 assert.equal(attack.hint,'+3000 siły, gdy atakuje');
 assert.match(spell.hint,/^SL: /);
 assert.equal(plain.hint,'');
});
