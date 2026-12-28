import test from 'node:test';
import assert from 'node:assert/strict';
import {validateCombatRules,dodgePct,criticalMultiplier,effectiveArmor,damageAfterArmor} from '../dist/domain/combat.js';
const r=validateCombatRules({normalCritPct:120,techniqueCritPct:200,techniqueArmorPct:20,minimumDamagePct:10,armorDivisor:2});
test('critical bonus adds directly to base percentage',()=>{assert.equal(criticalMultiplier(r,false,1),1.21);assert.equal(criticalMultiplier(r,true,1),2.01);});
test('[46c] unik z szybkości: progi, liniowo między nimi, limit',()=>{
 for(const [advantage,dodge] of [[0,0],[50,25],[100,50],[150,62.5],[200,75],[250,77.5],[300,80],[400,85],[450,87.5],[500,90],[5000,90]])
  for(const speed of [10,2000000])assert.ok(Math.abs(dodgePct(r,speed*(1+advantage/100),speed)-dodge)<1e-9,advantage+'%');
 assert.equal(dodgePct(r,500,1000),0);
 assert.equal(dodgePct(r,0,0),0);
 assert.equal(dodgePct(r,1,0),90);
});
test('[46c] progi uniku są edytowalne i nie mogą maleć',()=>{
 assert.equal(dodgePct(validateCombatRules({...r,speedDodgePct100:30}),200,100),30);
 assert.throws(()=>validateCombatRules({...r,speedDodgePct300:10}));
 // Brakujący próg dostaje domyślny i też nie może być mniejszy od poprzedniego.
 const {speedDodgePct200,...rest}=r;
 assert.throws(()=>validateCombatRules({...rest,speedDodgePct100:80}));
});
test('[46c] rewizja sprzed migracji 223 (próg i dzielnik) wczytuje się z domyślną tabelą',()=>{
 const pinned=validateCombatRules({normalCritPct:120,techniqueCritPct:200,dodgeThreshold:1000000,speedPerDodgePct:10000,techniqueArmorPct:20,minimumDamagePct:10,armorDivisor:2});
 assert.equal(dodgePct(pinned,200,100),50);
});
test('armor reduction and technique armor share same calculation',()=>{assert.equal(effectiveArmor(r,1000,30,false),700);assert.equal(effectiveArmor(r,1000,30,true),140);assert.equal(damageAfterArmor(r,100,100),50);assert.equal(damageAfterArmor(r,100,10000),10);});
