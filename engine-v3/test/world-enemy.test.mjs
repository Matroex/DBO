import test from 'node:test';
import assert from 'node:assert/strict';
import {loadWorldEnemy,worldEnemyState} from '../src/battle/world-enemy.mjs';
const rules={world_mob_stats:{strengthPerLevel:4,lagunaStrengthPerLevel:0,speedPerLevel:2,endurancePerLevel:3,attackPerStrength:.5,defensePerEndurance:.1,hpPerLevel:5,hpBonusThreshold:100,hpBonus:5000,goldPerLevel:5,trainingsPerLevel:1,mobHits:3,mobStatPct:50,bossStatPct:100,mobMinDamagePct:1,bossMinDamagePct:3},training:{bodyBase:0,soulBase:0,levelFactor:5,hourMultiplier:1.1},attributes:{attackPerStrength:.25,defensePerEndurance:.5,spiritAttackFactor:.5},
 hit:{normalCritPct:120,techniqueCritPct:200,dodgeThreshold:1000000,speedPerDodgePct:10000,techniqueArmorPct:20,minimumDamagePct:10,armorDivisor:2}};
const db=e=>({query:async sql=>({rows:sql.includes("kind='enemy'")?[{data:e}]:Object.entries(rules).map(([definition_id,data])=>({definition_id,data}))})});
test('mob stats come from its level, boss keeps manual HP',async()=>{
 const mob=await loadWorldEnemy(db({mode:'mob',name:'Mob',mapId:'forest',level:100}),'r','m');
 assert.ok(mob.stats.attack>0&&mob.stats.hp>0);assert.equal(mob.stats.gold,500);assert.equal(mob.minHitPct,1);
 const boss=await loadWorldEnemy(db({mode:'boss',name:'Boss',mapId:'forestEdge',level:500,stats:{hp:100000}}),'r','b');
 assert.equal(boss.stats.hp,100000);assert.equal(boss.stats.attack,2*(await loadWorldEnemy(db({mode:'mob',name:'M',mapId:'x',level:500}),'r','m')).stats.attack);
 const state=worldEnemyState(boss,1000,1500);
 assert.equal(state.nextAttack,2500);assert.equal(state.minHitPct,3);
 await assert.rejects(loadWorldEnemy(db({mode:'story'}),'r','x'),/Unknown/);
 await assert.rejects(loadWorldEnemy(db({mode:'boss',name:'B',mapId:'f',level:1,stats:{}}),'r','x'),/Invalid/);
});
