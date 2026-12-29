import test from 'node:test';
import assert from 'node:assert/strict';
import {quoteUpgrade} from '../dist/domain/upgrade.js';
import {upgradeRulesV1 as rules} from '../dist/domain/upgrade-rules-v1.js';
import {reforge} from '../dist/domain/reforge.js';

const races=['nameczanin','majin','demon-mrozu'];
const scaling={qualityMultipliers:[1,1,1,1,1],flatGrowth:1.5,percentTarget:5,percentTargetLevel:9,maxUpgrade:9};

test('race sets 250 and 500 inherit only percents, set 100 also flat values',()=>{
 const piece=(id,race)=>({id,slot:'zbroja',quality:0,requiredRace:race,base:{maxHp:50,defensePct:2}});
 for(const race of races)for(const [from,to,flat] of [['starter-blue-kimono',race+'-100-zbroja',true],[race+'-100-zbroja',race+'-250-zbroja',false],[race+'-250-zbroja',race+'-500-zbroja',false]]){
  const item={id:'x',definitionId:from,quality:0,level:9,bagSlot:0,inheritance:{},attributes:{}};
  const {inheritance}=reforge(scaling,item,piece(from,race),piece(to,race),race,to);
  assert.equal('maxHp' in inheritance,flat,to);
  assert.ok(inheritance.defensePct>0,to);
 }
});

test('race sets cost the same as the Earth sets on every step',()=>{
 const earth=Object.entries(rules.recipes.ziemianin);
 const catalog=new Map();
 // Miejsce to końcówka id setu; biały przedmiot ma miejsce swojego celu.
 for(const race of ['ziemianin',...races])for(const [from,to] of Object.entries(rules.recipes[race])){
  const slot=to.split('-').pop();
  for(const id of [from,to])catalog.set(id,{id,name:id,slot,quality:0,base:{}});
 }
 const cost=(id,level,race)=>{
  const quote=quoteUpgrade(id,level,{race,catalog,bonuses:{smithRank:1}});
  if(!quote)return quote;
  // Układ jak u Saiyan: liczba rodzajów materiałów bywa inna niż u Ziemian, ilość każdego rodzaju ta sama.
  const [dust,...rest]=quote.materials,reforger=rest.find(m=>m.id===rules.reforgerId);
  return {chance:quote.chance,gold:quote.gold,dust:dust.count,each:[...new Set(rest.filter(m=>m!==reforger).map(m=>m.count))],reforger:reforger?.count,reforge:quote.requiresReforge,target:Boolean(quote.targetId)};
 };
 for(const race of races)for(const pair of earth)for(const id of pair)for(let level=0;level<=13;level++){
  const own=id.replace(/^earth-/,race+'-');
  assert.deepEqual(cost(own,level,race),cost(id,level,'ziemianin'),race+' '+own+' +'+level);
 }
});
