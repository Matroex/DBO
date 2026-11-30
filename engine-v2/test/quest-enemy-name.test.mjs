import test from 'node:test';import assert from 'node:assert/strict';
import {matchesQuestEnemyName} from '../src/content/quest-enemy-name.mjs';
test('legacy training dummy case mismatch is accepted but variants and accents remain distinct',()=>{
 assert.equal(matchesQuestEnemyName('Kukła treningowa','Kukła Treningowa'),true);
 assert.equal(matchesQuestEnemyName('Żołnierz','Z\u0307ołnierz'),true);
 assert.equal(matchesQuestEnemyName('Kukła treningowa','Kukła Treningowa (Silny)'),false);
 assert.equal(matchesQuestEnemyName('Kukła treningowa','Kukla Treningowa'),false);
 assert.equal(matchesQuestEnemyName(null,null),false);
});
