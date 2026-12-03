import test from 'node:test';import assert from 'node:assert/strict';
import {matchesQuestEnemyName} from '../src/content/quest-enemy-name.mjs';
test('legacy training dummy case mismatch is accepted but variants and accents remain distinct',()=>{
 assert.equal(matchesQuestEnemyName('Kukła treningowa','Kukła Treningowa'),true);
 assert.equal(matchesQuestEnemyName('Żołnierz','Z\u0307ołnierz'),true);
 assert.equal(matchesQuestEnemyName('Kukła treningowa','Kukła Treningowa (Silny)'),false);
 assert.equal(matchesQuestEnemyName('Kukła treningowa','Kukla Treningowa'),false);
 assert.equal(matchesQuestEnemyName(null,null),false);
});

import {matchesQuestKill,baseMobId} from '../src/content/quest-enemy-name.mjs';
test('explicit variants count canonical mob family without widening exact-name quests',()=>{
 const step={requirement:'kill',mapId:'armyBase',target:'Najemnik Czerwonej Wstęgi',killVariants:[0,1,2]};
 const strong={mapId:'armyBase',name:'Najemnik Czerwonej Wstęgi (Silny)',variant:2,baseName:step.target};
 assert.equal(baseMobId('armybase:mob:1','armyBase',2),'armybase:mob:0');
 assert.equal(baseMobId('unrelated','armyBase',2),null);
 assert.equal(matchesQuestKill(step,strong),true);
 assert.equal(matchesQuestKill({...step,killVariants:[0]},strong),false);
 assert.equal(matchesQuestKill({...step,killVariants:[]},strong),false);
 assert.equal(matchesQuestKill(step,{...strong,mapId:'forest'}),false);
 assert.equal(matchesQuestKill(step,{...strong,baseName:'Inna rodzina'}),false);
});

test('legacy kill steps without a variant list count strong and super mobs of the same family only',()=>{
 const step={requirement:'kill',mapId:'forest',target:'Dzikie zwierzę'};
 const strong={mapId:'forest',name:'Dzikie zwierzę (Silny)',variant:2,baseName:'Dzikie zwierzę'};
 assert.equal(matchesQuestKill(step,strong),true);
 assert.equal(matchesQuestKill(step,{...strong,baseName:'Inna rodzina'}),false);
 assert.equal(matchesQuestKill(step,{...strong,baseName:undefined}),false);
});
