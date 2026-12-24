import test from 'node:test';
import assert from 'node:assert/strict';
import {parseWorldGroup,loadWorldGroup} from '../src/battle/world-group.mjs';
test('legacy group selection permits distinct slots including repeated variants',async()=>{
 assert.deepEqual(parseWorldGroup('forest:group:0,3,14'),{map:'forest',slots:[0,3,14]});
 for(const id of ['forest:group:0,0','forest:group:15','forest:group:0,1,2,3','forest:group:-1'])assert.throws(()=>parseWorldGroup(id));
 const variants=[1,2,3].map((variant,i)=>({definition_id:'forest:mob:'+i,data:{variant,mode:'mob',mapId:'forest',name:'Mob',level:5+i}}));
 const rules={world_mob_stats:{strengthPerLevel:4,lagunaStrengthPerLevel:0,speedPerLevel:2,endurancePerLevel:3,attackPerStrength:.5,defensePerEndurance:.1,hpPerLevel:5,hpBonusThreshold:100,hpBonus:5000,goldPerLevel:5,trainingsPerLevel:1,mobHits:3,mobStatPct:50,bossStatPct:100,mobMinDamagePct:1,bossMinDamagePct:3},attributes:{attackPerStrength:.25,defensePerEndurance:.5,spiritAttackFactor:.5},hit:{normalCritPct:120,techniqueCritPct:200,dodgeThreshold:1000000,speedPerDodgePct:10000,techniqueArmorPct:20,minimumDamagePct:10,armorDivisor:2}};
 const c={query:async(sql,args)=>({rows:sql.includes('content_revisions')?[]:sql.includes('lower(')?variants:sql.includes("kind='enemy'")?[{data:variants.find(v=>v.definition_id===args[1]).data}]:Object.entries(rules).map(([definition_id,data])=>({definition_id,data}))})};
 const g=await loadWorldGroup(c,'revision','forest:group:0,3,14');
 assert.deepEqual(g.map(x=>[x.slot,x.enemy.id]),[[0,'forest:mob:0'],[3,'forest:mob:0'],[14,'forest:mob:2']]);
});
