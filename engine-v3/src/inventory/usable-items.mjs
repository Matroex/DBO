import {randomInt} from 'node:crypto';
import {loadFishingRules,fishEffectKey} from '../content/fishing-rules.mjs';
import {queueEffect} from '../character/premium-effects.mjs';
import {packs,boosts,activate,shopState,shieldId,titleId} from '../character/dragon-shop.mjs';
import {updateStreak} from '../character/streak.mjs';
import {loadUsableRules,legacyUsableRules} from '../content/usable-rules.mjs';
import {loadChestRules,drawFromPool} from '../content/chest-rules.mjs';
import {applyManualZen} from '../character/zen-effects.mjs';
import {loadPlayerSnapshot} from '../battle/player-snapshot.mjs';
import {restoreVitals} from '../character/current-vitals.mjs';
import {currentVitalsNow,saveVitals} from '../character/vitals-regen.mjs';
import {validateBeanRules,legacyBeanRules} from '../../dist/domain/world-effects.js';
import {changeWallet} from '../economy/wallet.mjs';
import {isPremiumItem,usePremiumItem} from '../character/premium-effects.mjs';
import {fitsItemRace} from '../client/item-categories.mjs';
import {titleSlot} from '../character/titles.mjs';
import {boxItemId} from '../character/character-box-id.mjs';
import {defaultItemQuality} from '../content/item-definition.mjs';
import {grantItem,defaultBagCapacity,nextBagCell,loadBagRows,stackRows,stackTotal} from './repository.mjs';
import {allocateBagCells,bagOccupancy,isTallItem,bagSection,isMaterialItem} from '../client/inventory-view.mjs';
import {loadHighTowerRules,towerChestId} from '../content/high-tower-rules.mjs';
import {markBagId,markItemId} from '../client/marks.mjs';
import {rollMarkFromBag} from '../content/mark-rules.mjs';
import {loadMarkRules} from './marks.mjs';
import {forgetAscension} from '../character/ascension.mjs';
import {cardItemIds,loadCardRules,openPack} from '../content/card-rules.mjs';
import {addCards} from '../character/cards.mjs';
import {assertKiRoom} from './ki-energy.mjs';
import {parseBook,readBook,rewindReads,rewinderId} from '../character/technique-books.mjs';
import {ownValue} from '../../dist/domain/own.js';
// Fasolki (zen-bean-*) się UŻYWA (efekt od razu), skrzynie, sakwy i torebki (kontenery) się OTWIERA.
export const zenBeans=['zen-bean-red','zen-bean-blue','zen-bean-green','zen-bean-purple'];
const kiKinds=['ataku','mocy','ducha','mistrzostwa','boga','zniszczenia','demonow','zaswiatow'];
export const forgetItemId='zapomnienie-wyniesienia';
export const canOpenItem=(id,rules=legacyUsableRules())=>id===towerChestId||id===forgetItemId||!!parseBook(id)||id===rewinderId||id==='ki-particle'||id===markBagId||cardItemIds.includes(id)||Object.hasOwn(packs,id)||Object.hasOwn(boosts,id)||Object.hasOwn(rules.containers,id)||zenBeans.includes(id)||isPremiumItem(id);
// Przedmioty, z których wypadają inne przedmioty (poza szkatułkami): tylko je otwiera się po kilka.
export const givesItems=(id,rules)=>id===towerChestId||cardItemIds.includes(id)||id==='ki-particle'||id===markBagId||Object.hasOwn(packs,id)||Object.hasOwn(rules.containers,id);
export const operationPattern=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export async function once(c,{characterId,operationId,action,target,createdAt=null},run){
 if(typeof operationId!=='string'||!operationPattern.test(operationId))throw Error('invalid_request');
 // Callers authorize ownership; serialize operations with all other character mutations.
 const lock=await c.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[characterId]);
 if(!lock.rowCount)throw Error('character_missing');
 const {rows:[prior]}=await c.query('SELECT action,target,result FROM character_item_operation_receipts WHERE character_id=$1 AND operation_id=$2',[characterId,operationId]);
 if(prior){if(prior.action!==action||prior.target!==target)throw Error('item_operation_conflict');return {...prior.result,replayed:true};}
 const result=await run();
 await c.query('INSERT INTO character_item_operation_receipts(character_id,operation_id,action,target,result,created_at) VALUES($1,$2,$3,$4,$5::jsonb,coalesce($6,now()))',[characterId,operationId,action,target,JSON.stringify(result),createdAt]);
 return {...result,replayed:false};
}
async function published(c){
 const {rows:[rev]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
 if(!rev)throw Error('item_reward_unavailable');return rev.id;
}
async function rewardDefinition(c,revisionId,id){
 const {rows:[row]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id=$2",[revisionId,id]);
 const qualityId=defaultItemQuality(row?.data);if(!qualityId)throw Error('item_reward_unavailable');
 return {qualityId,data:row.data};
}
export async function add(c,characterId,revisionId,definitionId,quantity,preferred=null,bound=false,quality=null){
 const reward=await rewardDefinition(c,revisionId,definitionId),data=reward.data,qualityId=quality??reward.qualityId;
 // Merge only plain stacks. Keep existing slots and avoid swallowing upgraded items.
 if(data.stackable&&preferred===null){
  const {rows:[stack]}=await c.query("SELECT id,quantity FROM inventory_items WHERE character_id=$1 AND definition_id=$2 AND quality_id=$3 AND bag_slot IS NOT NULL AND upgrade_level=0 AND attributes=$4::jsonb ORDER BY bag_slot LIMIT 1 FOR UPDATE",[characterId,definitionId,qualityId,bound?'{"dragonBound":true}':'{}']);
  if(stack){
   const next=BigInt(stack.quantity)+BigInt(quantity);if(next.toString().length>40)throw Error('item_reward_unavailable');
   await c.query('UPDATE inventory_items SET quantity=$2 WHERE id=$1',[stack.id,next.toString()]);return;
  }
 }
 if(preferred!==null){
  const slot=await nextBagCell(c,{characterId,revisionId,definitionId,slot:data.slot,preferred});
  await c.query('INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot,attributes) VALUES($1,$2,$3,$4,$5,$6::jsonb)',[characterId,definitionId,qualityId,quantity,slot,bound?'{"dragonBound":true}':'{}']);return;
 }
 await grantItem(c,{characterId,revisionId,definitionId,qualityId,quantity,capacity:defaultBagCapacity,bound});
}
async function applyIdleBean(c,{characterId,color,revisionId}){
 if((await c.query("SELECT 1 FROM active_world_battles WHERE character_id=$1 AND status='running'",[characterId])).rowCount)throw Error('zen_battle_active');
 const p=await loadPlayerSnapshot(c,characterId,revisionId);
 const vitals=await currentVitalsNow(c,characterId,revisionId,p,restoreVitals);
 const {rows:[rules]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='world_beans'",[revisionId]);
 const beans=validateBeanRules(rules?.data??legacyBeanRules);
 if(color==='red'&&vitals.hp>=vitals.maxHp||color==='blue'&&vitals.ki>=vitals.maxKi)throw Error('bean_not_needed');
 const round=n=>Math.round(n*100000)/100000;
 if(color==='red')vitals.hp=round(Math.min(vitals.maxHp,vitals.hp+vitals.maxHp*beans.redRestorePct/100));
 else vitals.ki=round(Math.min(vitals.maxKi,vitals.ki+vitals.maxKi*beans.blueRestorePct/100));
 await saveVitals(c,characterId,vitals);
 return {color,hp:vitals.hp,ki:vitals.ki,maxHp:vitals.maxHp,maxKi:vitals.maxKi};
}
export async function openUsableItem(c,{characterId,itemId,operationId,quantity=1,roll=randomInt}){
 const many=quantity>1;
 return once(c,{characterId,operationId,action:'open',target:many?itemId+':'+quantity:itemId},()=>many?openMany(c,{characterId,itemId,quantity,roll}):openOne(c,{characterId,itemId,roll}));
}
// „Otwórz 5/10”: każda sztuka w osobnym SAVEPOINT, więc przy pełnym plecaku lub braku klucza zostaje to, co już otwarto.
const stops={'Inventory full':'inventory_full',ki_store_full:'ki_store_full',chest_key_missing:'chest_key_missing'};
async function openMany(c,{characterId,itemId,quantity,roll}){
 const rows=await stackRows(c,characterId,itemId);
 if(stackTotal(rows)<BigInt(quantity))throw Error('not_enough_items');
 const units=rows.flatMap(row=>Array(Math.min(quantity,Number(row.quantity))).fill(row.id)).slice(0,quantity);
 const rewards=new Map(),cards=[];let opened=0,stopped;
 for(const unit of units){
  await c.query('SAVEPOINT open_unit');
  try{
   const result=await openOne(c,{characterId,itemId:unit,roll});
   // Fasolki, wzmocnienia i tytuły nie dają przedmiotów: używa się ich po jednym.
   if(result.effect||result.title!==undefined)throw Error('item_not_usable');
   cards.push(...result.cards??[]);
   for(const r of result.rewards)rewards.set(r.definitionId,(rewards.get(r.definitionId)??0)+r.quantity);
  }catch(error){
   await c.query('ROLLBACK TO SAVEPOINT open_unit');
   stopped=stops[error.message];
   if(!opened||!stopped)throw error;
   break;
  }
  await c.query('RELEASE SAVEPOINT open_unit');
  opened++;
 }
 return {rewards:[...rewards].map(([definitionId,count])=>({definitionId,quantity:count})),opened,requested:quantity,...cards.length&&{cards},...stopped&&{stopped}};
}
async function openOne(c,{characterId,itemId,roll}){
  const {rows:[item]}=await c.query('SELECT id,definition_id,quantity,bag_slot,upgrade_level,attributes FROM inventory_items WHERE id=$1 AND character_id=$2 AND bag_slot IS NOT NULL FOR UPDATE',[itemId,characterId]);
  if(!item)throw Error('Item not available');
  const revisionId=await published(c),rules=await loadUsableRules(c,revisionId);
  const {data:definition}=await rewardDefinition(c,revisionId,item.definition_id).catch(()=>({data:null}));
  const isTitle=definition?.slot===titleSlot;
  // Smażona ryba: czasowy bonus z zasad łowienia.
  const meal=definition?.slot==='uzytkowy'?(await loadFishingRules(c)).fish.find(f=>f.friedId===item.definition_id):null;
  // Szkatułka: zużywa się razem ze swoim kluczem i daje jedną rzecz z puli.
  const chestRules=await loadChestRules(c,revisionId);
  const chest=[...chestRules?.chests??[],...chestRules?.bossChests??[]].find(x=>x.chestId===item.definition_id);
  if(chest)return openChest(c,{characterId,revisionId,item,chest});
  if(cardItemIds.includes(item.definition_id))return openCards(c,{characterId,revisionId,item,roll});
  // Skrzynia Wieży: pula z kreatora, bez klucza. Pustej nie da się otworzyć i się nie zużywa.
  if(item.definition_id===towerChestId){
   const pool=(await loadHighTowerRules(c,revisionId)).contents;
   if(!pool.length)throw Error('item_not_usable');
   return openChest(c,{characterId,revisionId,item,chest:{pool}});
  }
  // Skrzynia Postaci ma własne akcje; kontener z kreatora nie może jej zjeść razem z postacią.
  if(item.definition_id===boxItemId||!isTitle&&!meal&&!canOpenItem(item.definition_id,rules)||item.upgrade_level!==0||Object.keys(item.attributes??{}).some(k=>k!=='dragonBound'))throw Error('item_not_usable');
  // Sakwa znaków losuje rodzaj i poziom według szans z kreatora.
  const markRules=item.definition_id===markBagId?await loadMarkRules(c,revisionId):null;
  if(item.definition_id===markBagId&&!markRules)throw Error('item_not_usable');
  const drawn=markRules&&rollMarkFromBag(markRules,randomInt);
  const contents=drawn?[{itemId:markItemId(drawn.type,drawn.level),quantity:1}]:item.definition_id==='ki-particle'
   ?[{itemId:'energia-ki-'+kiKinds[randomInt(kiKinds.length)],quantity:1}]
   :ownValue(packs,item.definition_id)??(Object.hasOwn(rules.containers,item.definition_id)?rules.containers[item.definition_id]:null);
  if(isTitle&&!(await c.query('INSERT INTO character_titles(character_id,title_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[characterId,item.definition_id])).rowCount)throw Error('title_owned');
  if(isTitle){
   // Tytuł ma te same wymagania co sprzęt.
   const {rows:[character]}=await c.query('SELECT level,race_id FROM characters WHERE id=$1',[characterId]);
   if(character.level<(definition.requiredLevel??1))throw Error('Required level');
   if(!fitsItemRace(definition,character.race_id))throw Error('Required race');
  }
  const beanColor=item.definition_id.slice('zen-bean-'.length);
  // Czerwona i niebieska fasolka poza walką odnawiają HP i KI postaci, zielona i fioletowa włączają bonus czasowy.
  // Bez wyniesienia rzuca błąd, więc przedmiot się nie zużywa.
  const book=parseBook(item.definition_id);
  const effect=item.definition_id===forgetItemId?(await forgetAscension(c,characterId),{forgot:true}):book?{book:await readBook(c,{characterId,revisionId,...book,roll})}:item.definition_id===rewinderId?{book:await rewindReads(c,characterId)}:meal?{end:(await queueEffect(c,characterId,fishEffectKey(meal),meal.minutes/60)).toISOString()}:isPremiumItem(item.definition_id)?await usePremiumItem(c,characterId,item.definition_id):ownValue(boosts,item.definition_id)?await activate(c,characterId,item.definition_id):contents||isTitle?null:['red','blue'].includes(beanColor)?await applyIdleBean(c,{characterId,color:beanColor,revisionId}):await applyManualZen(c,{characterId,color:beanColor,revisionId});
  const remaining=BigInt(item.quantity)-1n;
  if(remaining===0n)await c.query('DELETE FROM inventory_items WHERE id=$1',[itemId]);
  else await c.query('UPDATE inventory_items SET quantity=$2 WHERE id=$1',[itemId,remaining.toString()]);
  if(isTitle)return {rewards:[],title:definition.name};
  if(effect)return {rewards:[],effect};
  // Jak przy szkatułce: odmowa nie może zależeć od wylosowanej rzeczy, inaczej pełny plecak (lub karta energii) to darmowe przelosowanie.
  if(markRules)await assertBagRoom(c,characterId,revisionId,Object.keys(markRules.typeWeights).flatMap(type=>markRules.levelWeights.map((_,level)=>markItemId(type,level))));
  if(item.definition_id==='ki-particle')for(const kind of kiKinds){
   const definitionId='energia-ki-'+kind;
   await assertKiRoom(c,characterId,definitionId,(await rewardDefinition(c,revisionId,definitionId)).qualityId);
  }
  for(const {itemId:definitionId,quantity} of contents){
   const preferred=item.definition_id==='skrzynia-lesnego-wojownika'&&remaining===0n&&contents.length===1&&quantity===1?item.bag_slot:null;
   await add(c,characterId,revisionId,definitionId,quantity,preferred,!!item.attributes?.dragonBound||!!ownValue(packs,item.definition_id));
  }
  return {rewards:contents.map(({itemId:definitionId,quantity})=>({definitionId,quantity}))};
}
// Wolne pole pod największą z możliwych nagród, w każdej części plecaka, do której pula może trafić.
async function assertBagRoom(c,characterId,revisionId,itemIds){
 const {rows}=await c.query("SELECT definition_id,data->>'slot' AS slot FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id=ANY($2)",[revisionId,itemIds]);
 const {used}=bagOccupancy(await loadBagRows(c,characterId,revisionId),defaultBagCapacity);
 for(const material of [false,true]){
  const part=rows.filter(r=>isMaterialItem(r.definition_id,r)===material);
  if(!part.length)continue;
  const tallest=part.map(r=>isTallItem(r.slot)).reduce((a,b)=>Number(b)>Number(a)?b:a,false),[start,end]=bagSection(material);
  if(!allocateBagCells(new Set(used),tallest,1,end,start).length)throw Error('Inventory full');
 }
}
const consumeOne=(c,row)=>BigInt(row.quantity)===1n?c.query('DELETE FROM inventory_items WHERE id=$1',[row.id]):c.query('UPDATE inventory_items SET quantity=$2 WHERE id=$1',[row.id,(BigInt(row.quantity)-1n).toString()]);
// Karty i Boostery nie trafiają do plecaka, tylko do albumu. Wyłączony system niczego nie zużywa.
async function openCards(c,{characterId,revisionId,item,roll}){
 const rules=await loadCardRules(c,revisionId);
 if(!rules?.enabled||!rules.cards.length||item.upgrade_level!==0)throw Error('item_not_usable');
 const cards=openPack(rules,item.definition_id,roll);
 await consumeOne(c,item);
 for(const {cardId,holo} of cards)await addCards(c,characterId,cardId,holo,1,!!item.attributes?.dragonBound);
 return {rewards:[],cards:cards.map(({cardId,holo})=>{return {cardId,holo,...rules.cards.find(x=>x.id===cardId)};})};
}
async function openChest(c,{characterId,revisionId,item,chest}){
 const plain=row=>row.upgrade_level===0&&Object.keys(row.attributes??{}).every(k=>k==='dragonBound');
 if(!plain(item))throw Error('item_not_usable');
 // [53a] Skrzynia bossa nie ma klucza; z pustą pulą nie otwiera się i nie zużywa.
 if(!chest.pool.length)throw Error('chest_empty');
 let key=null;
 if(chest.keyId){
  const {rows:keys}=await c.query('SELECT id,quantity,upgrade_level,attributes FROM inventory_items WHERE character_id=$1 AND definition_id=$2 AND bag_slot IS NOT NULL ORDER BY bag_slot FOR UPDATE',[characterId,chest.keyId]);
  key=keys.find(plain);
  if(!key)throw Error('chest_key_missing');
 }
 await consumeOne(c,item);if(key)await consumeOne(c,key);
 // Miejsce sprawdzamy przed losowaniem i pod największą rzecz z puli: inaczej przy pełnym plecaku dałoby się losować od nowa za darmo.
 await assertBagRoom(c,characterId,revisionId,chest.pool.map(r=>r.itemId));
 const drawn=drawFromPool(chest.pool,randomInt);
 await add(c,characterId,revisionId,drawn.itemId,drawn.quantity,null,!!(item.attributes?.dragonBound||key?.attributes?.dragonBound),drawn.qualityId??null);
 return {rewards:[{definitionId:drawn.itemId,quantity:drawn.quantity}]};
}
export async function buySenzuBag(c,{characterId,operationId,expectedPrice=null}){
 return once(c,{characterId,operationId,action:'buy_senzu',target:'senzu-bean-bag'},async()=>{
  const revisionId=await published(c),rules=await loadUsableRules(c,revisionId);
  if(!rules.shop.enabled||!Object.hasOwn(rules.containers,'senzu-bean-bag'))throw Error('shop_unavailable');
  if(expectedPrice!==null&&expectedPrice!==rules.shop.price)throw Error('shop_price_conflict');
  await changeWallet(c,{characterId,currencyId:'dragon_coin',delta:-BigInt(rules.shop.price),operationId,reason:'dragon_shop:senzu-bean-bag'});
  await add(c,characterId,revisionId,'senzu-bean-bag',1,null,true);
  return {price:rules.shop.price,rewards:[{definitionId:'senzu-bean-bag',quantity:1}]};
 });
}

export async function buyDragonOffer(c,{characterId,operationId,day,createdAt,expectedPrice,offer='senzu-bean-bag'}){
 if(offer==='senzu-bean-bag')return buySenzuBag(c,{characterId,operationId,expectedPrice});
 return once(c,{characterId,operationId,action:'shop_buy',createdAt,target:'dragon:'+offer},async()=>{
  const revisionId=await published(c),rules=await loadUsableRules(c,revisionId);
  const state=await shopState(c,characterId,day,rules);
  const found=state.offers.find(o=>o.key===offer);
  if(!rules.shop.enabled||!found?.available)throw Error('shop_unavailable');
  if(found.price!==expectedPrice)throw Error('shop_price_conflict');
  if(found.remaining===0)throw Error('shop_limit');
  await changeWallet(c,{characterId,currencyId:'dragon_coin',delta:-BigInt(found.price),operationId,reason:'dragon_shop:'+offer});
  if(offer===shieldId)await updateStreak(c,characterId,day,true);
  else await add(c,characterId,revisionId,offer,1,null,offer!==titleId);
  return {price:found.price,rewards:[{definitionId:offer,quantity:1}]};
 });
}
