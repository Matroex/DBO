import test from 'node:test';
import assert from 'node:assert/strict';
import {previewItem} from '../src/content/item-preview.mjs';
import {itemTooltipView} from '../src/inventory/item-view.mjs';
import {resolveSmithBonuses} from '../dist/domain/smith-bonuses.js';

// Przedmiot bez końca ulepszeń nie ma limitu, więc bonus znaku na +13 (limit 10) rośnie dalej
// jak statystyki. Wzrost 1,5 z zaokrągleniem w górę: z 10 na +13 robi się 2052 (na +10 byłoby 608),
// a z 1 robi się 315.
const scaling={qualityMultipliers:[1,1.1,1.25,1.5,2],maxUpgrade:10,flatGrowth:1.5,percentTarget:5,percentTargetLevel:9};
const signs=key=>[{key,base:key==='hp'?10:1,mode:'flat',threshold:0}];
const endless=[['przedmiot spoza PvP','royal-500-zbroja','pvm'],['przedmiot PvP','zbroja-areny','pvp']];

for(const [label,id,category] of endless){
 const data={name:'Zbroja',category,slot:'zbroja',stackable:false,qualityIds:['common'],base:{defense:10}};
 test('dymek i kreator liczą bonus znaku ponad limit: '+label,()=>{
  const view=itemTooltipView({item_scaling:scaling,sign_bonuses:{[id]:signs('hp')}},{definition_id:id,quality_id:'common',upgrade_level:13,attributes:{}},data);
  assert.deepEqual(view?.signBonuses,[{key:'hp',value:2052}]);
  assert.equal(view.stats.defense,2052);
  const definitions=[{kind:'combat_rules',id:'item_scaling',data:scaling},{kind:'combat_rules',id:'sign_bonuses',data:{[id]:signs('hp')}}];
  assert.equal(previewItem(definitions,{id,data,qualityId:'common',level:13}).resolved.hp,2052);
 });
 test('kowal liczy bonus znaku ponad limit: '+label,()=>{
  assert.equal(resolveSmithBonuses(scaling,{[id]:signs('upgradeChancePct')},{},[{id,category,level:13,base:{}}]).main,315);
 });
}

test('przedmiot z limitem ulepszeń nadal nie liczy bonusu znaku ponad limit',()=>{
 assert.throws(()=>resolveSmithBonuses(scaling,{'zbroja-lasu':signs('upgradeChancePct')},{},[{id:'zbroja-lasu',level:13,base:{}}]),/Invalid sign level/);
});
