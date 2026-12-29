import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {defaultItemQuality,validateItemDefinition} from '../src/content/item-definition.mjs';
import {buildKnowledge} from '../src/content/knowledge-index.mjs';
import {upgradeBagItem} from '../src/inventory/upgrade.mjs';
import {upgradeRulesV1 as rules} from '../dist/domain/upgrade-rules-v1.js';
import {quoteUpgrade,resolveUpgrade} from '../dist/domain/upgrade.js';
import {validateItemScalingRules,isEndlessEquipment} from '../dist/domain/item-scaling.js';
import {qualityRecipeTier} from '../dist/domain/quality-upgrade.js';
import {validateBonusMap} from '../dist/domain/equipment-bonuses.js';

const slots=['bron','opaska','kolczyki','naszyjnik','zbroja','rekawice','pas','pierscien','buty'];
const whites=['starter-red-staff','white-headband','white-earrings','white-amulet','starter-blue-kimono','white-gloves','starter-white-belt','white-ring','starter-black-boots'];
const newRaces=['nameczanin','majin','demon-mrozu'];
const saiyanSlot=s=>s==='bron'?'miecz':s;
const ladders={
 saiyan:s=>['sayan-50-'+saiyanSlot(s),'sayan-250-'+saiyanSlot(s),'royal-500-'+(s==='zbroja'?'pancerz':saiyanSlot(s))+'-krola-saiyan'],
 ...Object.fromEntries([['ziemianin','earth'],...newRaces.map(r=>[r,r])].map(([race,p])=>[race,s=>[100,250,500].map(l=>p+'-'+l+'-'+s)]))
};
const published=async pool=>(await pool.query("SELECT d.kind,d.definition_id AS id,d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published'")).rows;

test('every race takes all nine white pieces from +9 through sets 100, 250 and 500',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const rows=await published(pool);
  const items=new Map(rows.filter(r=>r.kind==='item').map(r=>[r.id,r.data]));
  const scaling=validateItemScalingRules(rows.find(r=>r.kind==='combat_rules'&&r.id==='item_scaling').data);
  const catalog=new Map([...items].filter(([id])=>!id.startsWith('energia-ki-')).map(([id,data])=>[id,{id,...data,quality:qualityRecipeTier(defaultItemQuality(data)),base:validateBonusMap(data.base)}]));
  for(const [race,ladder] of Object.entries(ladders))for(const [i,slot] of slots.entries()){
   let item={id:'x',definitionId:whites[i],quality:0,level:9,bagSlot:0,inheritance:{},attributes:{}};
   const context={race,catalog,bonuses:{smithRank:1}};
   for(const target of ladder(slot)){
    const outcome=resolveUpgrade({...item,level:9},context,scaling,0);
    assert.equal(outcome?.item.definitionId,target,race+' '+item.definitionId);
    assert.deepEqual([outcome.success,outcome.item.level],[true,0]);
    item=outcome.item;
   }
   assert.ok(isEndlessEquipment(item.definitionId),item.definitionId);
   assert.equal(quoteUpgrade(item.definitionId,9,context).targetId,null);
  }
  // Statystyki jak u Ziemian; różni się tylko nazwa, rasa i grafika.
  const stats=({name,requiredRace,image,description,...rest})=>rest;
  for(const race of newRaces)for(const level of [100,250,500])for(const slot of slots){
   const data=items.get(race+'-'+level+'-'+slot);
   validateItemDefinition(data);
   assert.deepEqual(stats(data),stats(items.get('earth-'+level+'-'+slot)));
   assert.deepEqual([data.requiredRace,data.image],[race,'assets/items/'+race+'-'+level+'-'+slot+'.png']);
  }
  assert.equal(items.get('nameczanin-100-bron').name,'Bicz Adepta Namek');
  assert.equal(items.get('majin-500-zbroja').name,'Zbroja Pradawnego Majina');
  // Ustawienie z kreatora wygrywa z domyślnym celem.
  const custom={upgradeRecipes:{'majin:starter-red-staff:10':{chance:100,materials:[],target:'majin-250-bron'}}};
  assert.equal(quoteUpgrade('starter-red-staff',9,{race:'majin',catalog,overrides:custom}).targetId,'majin-250-bron');

  // Każdy z dziewięciu setów ma własną listę materiałów, które są w grze i mają źródło w Bazie wiedzy.
  const knowledge=buildKnowledge(rows);
  const lists=new Set();
  for(const race of newRaces)for(const level of [100,250,500]){
   const tier=rules.tiers.find(t=>t.prefix===race+'-'+level+'-');
   const materials=[...tier.early,...tier.late];
   lists.add([...materials].sort().join());
   for(const id of materials){
    assert.equal(items.get(id)?.stackable,true,id);
    assert.ok(knowledge.items.get(id)?.sources.length,'brak źródła: '+id);
   }
  }
  assert.equal(lists.size,9);
  for(const race of newRaces){
   const weapon=knowledge.items.get(race+'-100-bron');
   assert.equal(weapon.dept,'bronie');
   assert.deepEqual(weapon.sources.map(s=>[s.path[0].label,s.needs[0].id]),[['Kowal: przekucie na +10','starter-red-staff']]);
   assert.deepEqual(knowledge.items.get(race+'-500-buty').sources.map(s=>s.needs[0].id),[race+'-250-buty']);
  }
 }finally{await pool.end();}
});

test('a white staff already waiting on +9 reforges into the weapon of its race',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const {rows:[account]}=await pool.query("INSERT INTO accounts(login,password_hash) VALUES($1,'test') RETURNING id",['sets_'+randomUUID()]);
  for(const [slot,race] of newRaces.entries()){
   const {rows:[c]}=await pool.query('INSERT INTO characters(account_id,name,race_id,slot) VALUES($1,$2,$3,$4) RETURNING id',[account.id,'Sety '+race,race,slot]);
   const add=async(definition,bag,quantity,level=0)=>(await pool.query(
    "INSERT INTO inventory_items(character_id,definition_id,quality_id,bag_slot,quantity,upgrade_level) VALUES($1,$2,'common',$3,$4,$5) RETURNING id",[c.id,definition,bag,quantity,level])).rows[0].id;
   const itemId=await add('starter-red-staff',0,1,9);
   await add('dragon-ball-dust',1,10);
   await add('upgrade-reforger',2,1);
   await pool.query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'gold',50000)",[c.id]);
   const result=await upgradeBagItem(pool,{accountId:account.id,characterId:c.id,itemId,operationId:randomUUID(),bonuses:{smithRank:1}});
   assert.deepEqual([result.success,result.definitionId,result.level],[true,race+'-100-bron',0]);
  }
 }finally{await pool.end();}
});
