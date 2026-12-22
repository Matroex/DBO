import test from 'node:test';
import assert from 'node:assert/strict';
import {parseWorldGroup,loadWorldGroup} from '../src/battle/world-group.mjs';
test('legacy group selection permits distinct slots including repeated variants',async()=>{
 assert.deepEqual(parseWorldGroup('forest:group:0,3,14'),{map:'forest',slots:[0,3,14]});
 for(const id of ['forest:group:0,0','forest:group:15','forest:group:0,1,2,3','forest:group:-1'])assert.throws(()=>parseWorldGroup(id));
 const variants=[1,2,3].map((variant,i)=>({definition_id:'forest:mob:'+i,data:{variant,mode:'mob',mapId:'forest',name:'Mob',level:5+i}}));
 const rules={strengthPerLevel:4,lagunaStrengthPerLevel:0,speedPerLevel:2,endurancePerLevel:3,attackPerStrength:.5,defensePerEndurance:.1,hpPerLevel:5,hpBonusThreshold:100,hpBonus:5000,goldPerLevel:5};
 const c={query:async(sql,args)=>({rows:sql.includes('content_revisions')?[]:sql.includes('lower(')?variants:[{kind:'enemy',data:variants.find(v=>v.definition_id===args[1]).data},{kind:'combat_rules',data:rules}]})};
 const g=await loadWorldGroup(c,'revision','forest:group:0,3,14');
 assert.deepEqual(g.map(x=>[x.slot,x.enemy.id]),[[0,'forest:mob:0'],[3,'forest:mob:0'],[14,'forest:mob:2']]);
});
