import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveHit} from '../dist/domain/hit.js';
import {techniqueAttack,intelligenceReduction} from '../dist/domain/techniques.js';
const r={normalCritPct:120,techniqueCritPct:200,techniqueArmorPct:20,minimumDamagePct:10,armorDivisor:2};
const t={kiAttackFactor:1.25,intelligenceReductionFactor:1,maxIntelligenceReduction:.5,cooldownRounds:13};
const base={attack:1000,armor:600,attackerSpeed:1000000,defenderSpeed:1000000,technique:false,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
// Independent reference calculation transcribed from legacy js/story-combat.js.
function legacy(i,random){
 const n=v=>Math.max(0,Number(v)||0),roll=p=>Math.min(100,n(p))>0&&random()*100<Math.min(100,n(p));
 // [46b] Redukcje i przebicie świadomie różnią się od starej gry: działa suma/(suma+100).
 const soft=v=>100*n(v)/(n(v)+100);
 const diff=Math.max(0,i.defenderSpeed-i.attackerSpeed);
 // [46c] Unik świadomie różni się od starej gry: tabela przewagi procentowej, limit 90.
 const adv=diff===0?0:100*diff/i.attackerSpeed;
 const dodge=adv>=500?90:adv>=400?85+(adv-400)*.05:adv>=300?80+(adv-300)*.05:adv>=200?75+(adv-200)*.05:adv>=100?50+(adv-100)*.25:adv*.5;
 if(roll(dodge))return {damage:0,critical:false,dodged:true};
 const armor=i.armor*(i.technique?.2:1)*(1-soft(i.penetrationPct)/100);
 const dealt=i.attack>0?i.attack*Math.max(.1,1-armor/(2*i.attack)):0;
 const damage=dealt*Math.max(0,1+i.averageDamagePct/100)*(1-i.intelligenceReduction)*(1+n(i.outgoingRacePct)/100)*Math.max(0,1-soft(i.incomingRacePct)/100)*Math.max(0,1-(i.technique?soft(i.techniqueReductionPct):0)/100);
 const critical=damage>0&&(i.forcedCriticalMultiplier>0||roll(i.criticalChancePct));
 const multiplier=i.forcedCriticalMultiplier||((i.technique?2:1.2)+n(i.criticalBonusPct)/100);
 return {damage:(critical?damage*multiplier*(1-soft(i.criticalReductionPct)/100):damage)*(1-i.guardReduction),critical,dodged:false};
}
test('legacy hit parity across criticals, armor, speed dodge table and combined bonuses',()=>{
 for(const technique of [false,true])for(const attackerSpeed of [0,999999,1000000,1100000,2000000])for(const defenderSpeed of [0,1000000,2000000])for(const sample of [0,.009,.5,.9,.999])for(const patch of [{},{armor:100000,penetrationPct:35,criticalChancePct:100,criticalBonusPct:7},{averageDamagePct:-20,outgoingRacePct:25,incomingRacePct:10,techniqueReductionPct:15,intelligenceReduction:.3,guardReduction:.1,criticalChancePct:65,criticalReductionPct:20},{forcedCriticalMultiplier:1.125,criticalReductionPct:25}]){
  const input={...base,technique,attackerSpeed,defenderSpeed,...patch};
  const actual=resolveHit(r,input,()=>sample),expected=legacy(input,()=>sample);
  assert.equal(actual.dodged,expected.dodged);assert.equal(actual.critical,expected.critical);
  assert.ok(Math.abs(actual.damage-expected.damage)<1e-8,JSON.stringify(input));
 }
});
test('technique power and intelligence reduction follow the 2026-12 formulas (KI x1.25, 1% per 1% intelligence, max 50%)',()=>{
 for(const modeAttack of [0,50,1000])for(const ki of [0,10000,100000])for(const intelligence of [0,20000,100000])for(const pct of [0,15,100]){
  const expected=(50+modeAttack+ki*1.25)*(1+pct/100)*(1+25/100);
  assert.equal(techniqueAttack(t,50,modeAttack,ki,pct,25),expected);
  assert.equal(intelligenceReduction(t,intelligence,ki),ki>0?Math.min(.5,Math.max(0,intelligence/ki-1)):intelligence>0?.5:0);
 }
});
