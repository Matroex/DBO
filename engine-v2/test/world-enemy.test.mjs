import test from 'node:test';
import assert from 'node:assert/strict';
import {loadWorldEnemy,worldEnemyState} from '../src/battle/world-enemy.mjs';
const rules={strengthPerLevel:4,lagunaStrengthPerLevel:0,speedPerLevel:2,endurancePerLevel:3,attackPerStrength:.5,defensePerEndurance:.1,hpPerLevel:5,hpBonusThreshold:100,hpBonus:5000,goldPerLevel:5};
const db=e=>({query:async()=>({rows:[{kind:'enemy',data:e},{kind:'combat_rules',data:rules}]})});
test('mob defaults and boss explicit stats',async()=>{
 const mob=await loadWorldEnemy(db({mode:'mob',name:'Mob',mapId:'forest',level:100}),'r','m');
 assert.equal(mob.stats.hp,5500);assert.equal(mob.stats.attack,200);
 const boss=await loadWorldEnemy(db({mode:'boss',name:'Boss',mapId:'forestEdge',level:500,stats:{strength:20000,speed:25000,endurance:50000,intelligence:10000,ki:20000,attack:2000,defense:30000,hp:100000}}),'r','b');
 assert.equal(boss.stats.attack,2000);
 assert.equal(worldEnemyState(boss,1000,1500).nextAttack,2500);
 await assert.rejects(loadWorldEnemy(db({mode:'story'}),'r','x'),/Unknown/);
});
