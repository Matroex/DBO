// Łowienie: czas i losowanie liczy serwer. Próby rozliczamy leniwie, przy każdym wejściu, z upływu czasu.
import {randomInt} from 'node:crypto';
import {loadFishingRules,fishingItemIds,rodId,bonesId,shellId,rodMaxLevel,sessionMinutes} from '../content/fishing-rules.mjs';
import {rollAttempts,weighted,catchChance,rareChance,expectedMinutes} from './fishing-rolls.mjs';
import {published,qualityOf,tradeRange,isUuid} from './shop.mjs';
import {once,add} from '../inventory/usable-items.mjs';
import {grantItem,defaultBagCapacity,restackBag} from '../inventory/repository.mjs';
import {changeWallet} from '../economy/wallet.mjs';
import {lockWorldGameplay} from '../battle/world-gameplay-lock.mjs';
import {travelling} from './travel.mjs';
import {addRebirthCounter} from './rebirth-counters.mjs';
import {ownValue} from '../../dist/domain/own.js';

const random=()=>randomInt(0,1000000000)/1000000000;
async function revisionId(c){return (await c.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0].id;}
// Zabiera sztuki ze stosów w plecaku; rzuca, gdy jest ich za mało.
async function take(c,characterId,definitionId,quantity){
 const {rows}=await c.query('SELECT id,quantity FROM inventory_items WHERE character_id=$1 AND definition_id=$2 AND bag_slot IS NOT NULL ORDER BY bag_slot FOR UPDATE',[characterId,definitionId]);
 let left=BigInt(quantity);
 for(const row of rows){
  if(!left)break;
  const have=BigInt(row.quantity),used=have<left?have:left;left-=used;
  if(used===have)await c.query('DELETE FROM inventory_items WHERE id=$1',[row.id]);
  else await c.query('UPDATE inventory_items SET quantity=$2 WHERE id=$1',[row.id,(have-used).toString()]);
 }
 if(left)throw Error('fishing_no_item');
}
async function bagCounts(c,characterId,ids){
 const {rows}=await c.query('SELECT definition_id,sum(quantity)::float8 AS total FROM inventory_items WHERE character_id=$1 AND bag_slot IS NOT NULL AND definition_id=ANY($2::text[]) GROUP BY definition_id',[characterId,ids]);
 return new Map(rows.map(r=>[r.definition_id,r.total]));
}
async function rods(c,characterId){
 const {rows}=await c.query("SELECT id,upgrade_level,COALESCE((attributes->>'fishPoints')::int,0) AS points FROM inventory_items WHERE character_id=$1 AND definition_id=$2 AND bag_slot IS NOT NULL ORDER BY upgrade_level DESC,points DESC,id",[characterId,rodId]);
 return rows.map(r=>({id:r.id,level:r.upgrade_level,points:r.points}));
}
async function give(c,characterId,revision,items){
 for(const [definitionId,quantity] of Object.entries(items))await add(c,characterId,revision,definitionId,quantity);
 await addRebirthCounter(c,characterId,'miniBalls',items['miniaturowe-smocze-kule']);
}
const bump=(map,key,amount=1)=>{if(key)map[key]=(ownValue(map,key)??0)+amount;return map;};

// Dolicza minione minuty i punkty wędki. Wołane pod blokadą wiersza postaci.
export async function settleFishing(c,characterId,rules,rng=random){
 const {rows:[session]}=await c.query('SELECT rod_id,setup,state,ends_at,starts_at,floor(extract(epoch FROM LEAST(clock_timestamp(),ends_at)-starts_at)/60)::int AS minutes,ends_at<=clock_timestamp() AS finished,floor(extract(epoch FROM clock_timestamp()-starts_at)*1000)::float8 AS elapsed_ms FROM fishing_sessions WHERE character_id=$1 FOR UPDATE',[characterId]);
 if(!session)return null;
 const {state,caught}=rollAttempts(session.setup,session.state,session.minutes,rng);
 if(state.processed===session.state.processed)return session;
 await c.query('UPDATE fishing_sessions SET state=$2::jsonb WHERE character_id=$1',[characterId,JSON.stringify(state)]);
 await addRebirthCounter(c,characterId,'fish',caught);
 const level=session.setup.rodLevel;
 if(caught&&level<rodMaxLevel)await c.query("UPDATE inventory_items SET attributes=attributes||jsonb_build_object('fishPoints',LEAST($3::int,COALESCE((attributes->>'fishPoints')::int,0)+$4::int)) WHERE id=$2 AND character_id=$1 AND upgrade_level=$5",[characterId,session.rod_id,rules.upgradePoints[level],caught,level]);
 return {...session,state};
}

export class FishingService{
 constructor(pool,{loadMap=null,rng=random}={}){Object.assign(this,{pool,loadMap,rng});}
 async locked(accountId,characterId,fn){
  const c=await this.pool.connect();
  try{
   await c.query('BEGIN');
   const own=await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[characterId,accountId]);
   if(!own.rowCount)throw Error('not_found');
   const rules=await loadFishingRules(c);
   const {rows:[angler]}=await c.query('SELECT rod_id,bait FROM character_fishing WHERE character_id=$1',[characterId]);
   const session=await settleFishing(c,characterId,rules,this.rng);
   const result=await fn(c,{rules,angler,session});
   await c.query('COMMIT');return result;
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 async here(c,characterId){
  await lockWorldGameplay(c);
  if(await travelling(c,characterId))throw Error('travel_active');
  const {rows:[here]}=await c.query('SELECT map_id,position_x,position_y FROM character_world_location WHERE character_id=$1',[characterId]);
  const map=here&&this.loadMap?await this.loadMap(c,here.map_id):null;
  return {map,near:p=>Math.hypot(p.x-here.position_x,p.y-here.position_y)<=tradeRange};
 }
 async view(c,characterId,result){
  const rules=await loadFishingRules(c);
  const session=await settleFishing(c,characterId,rules,this.rng);
  const {rows:[angler]}=await c.query('SELECT rod_id,bait FROM character_fishing WHERE character_id=$1',[characterId]);
  if(!angler)return {unlocked:false};
  await restackBag(c,characterId);
  const ids=fishingItemIds(rules),counts=await bagCounts(c,characterId,ids),owned=await rods(c,characterId);
  const defs=(await c.query(published+"d.kind='item' AND d.definition_id=ANY($1::text[])",[ids])).rows;
  const items=Object.fromEntries(defs.map(r=>[r.definition_id,{name:r.data.name,image:r.data.image??null,description:r.data.description??''}]));
  const {rows:[wallet]}=await c.query("SELECT balance FROM wallets WHERE character_id=$1 AND currency_id='gold'",[characterId]);
  const rod=owned.find(r=>r.id===angler.rod_id)??owned[0]??null;
  const bait=rules.baits.find(b=>b.itemId===angler.bait)?.itemId??rules.baits.find(b=>counts.get(b.itemId))?.itemId??rules.baits[0].itemId;
  const out={unlocked:true,gold:String(wallet?.balance??0),items,rods:owned.map(r=>({...r,needed:r.level<rodMaxLevel?rules.upgradePoints[r.level]:null,upgradePct:r.level<rodMaxLevel?rules.upgradePct[r.level]:null,rarePct:rules.rarePct[r.level],catchPct:rules.catchPct[r.level]})),
   rodId:rod?.id??null,bait,rodPrice:rules.rodPrice,
   baits:rules.baits.map(b=>({...b,count:counts.get(b.itemId)??0})),
   fish:rules.fish.map(f=>({...f,raw:counts.get(f.rawId)??0,dead:counts.get(f.deadId)??0,fried:counts.get(f.friedId)??0})),
   bones:counts.get(bonesId)??0,shells:counts.get(shellId)??0,session:null,...result&&{result}};
  if(session){
   const {setup,state}=session,active=state.baits.find(b=>b.count>0)??null;
   const catchPct=active?catchChance(setup,active,state.luck):null;
   const loot={...state.loot};
   if(session.finished)for(const b of state.baits)if(b.count)bump(loot,b.itemId,b.count);
   out.session={finished:session.finished,elapsedMs:Math.min(session.elapsed_ms,new Date(session.ends_at)-new Date(session.starts_at)),
    nextCheckMs:session.finished?0:60000-session.elapsed_ms%60000,luck:state.luck,attempts:state.processed,
    baits:state.baits.map(b=>({itemId:b.itemId,count:b.count})),activeBait:active?.itemId??null,
    catchPct,rarePct:active?rareChance(setup,active,state.luck):null,averageMinutes:catchPct===null?null:expectedMinutes(catchPct),
    rodId:session.rod_id,rodLevel:setup.rodLevel,loot};
  }
  return out;
 }
 read(accountId,characterId){return this.locked(accountId,characterId,c=>this.view(c,characterId));}
 // Pierwsza rozmowa z Rybakiem: wędka raz na postać.
 gift(accountId,characterId){
  return this.locked(accountId,characterId,async(c,{rules})=>{
   const {map,near}=await this.here(c,characterId);
   if(!(map?.npc??[]).some(n=>n.fisher===true&&near(n)))throw Error('fisher_too_far');
   const first=(await c.query('INSERT INTO character_fishing(character_id) VALUES($1) ON CONFLICT DO NOTHING',[characterId])).rowCount>0;
   if(first)await add(c,characterId,await revisionId(c),rodId,1);
   return {...await this.view(c,characterId),greeting:rules.greeting,given:first};
  });
 }
 // Akcje poniżej wymagają wędki od Rybaka.
 act(accountId,characterId,fn){
  return this.locked(accountId,characterId,(c,context)=>{if(!context.angler)throw Error('fishing_locked');return fn(c,context);});
 }
 // Powtórzone żądanie z tym samym operationId niczego nie robi drugi raz.
 operation(accountId,characterId,operationId,target,run){
  return this.act(accountId,characterId,async(c,context)=>{
   const {replayed,...result}=await once(c,{characterId,operationId,action:'fishing',target},()=>run(c,context));
   return this.view(c,characterId,result);
  });
 }
 buy(accountId,characterId,{itemId,quantity,price,operationId}){
  return this.operation(accountId,characterId,operationId,'buy:'+itemId+':'+quantity,async(c,{rules})=>{
   const listed=itemId===rodId?rules.rodPrice:rules.baits.find(b=>b.itemId===itemId)?.price;
   if(!listed||itemId===rodId&&quantity!==1)throw Error('item_unavailable');
   if(listed!==price)throw Error('price_changed');
   await changeWallet(c,{characterId,currencyId:'gold',delta:-BigInt(price)*BigInt(quantity),operationId,reason:'fishing_buy:'+itemId});
   const revision=await revisionId(c);
   if(itemId===rodId){
    const {rows:[def]}=await c.query(published+"d.kind='item' AND d.definition_id=$1",[itemId]);
    if(!def)throw Error('item_unavailable');
    await grantItem(c,{characterId,revisionId:revision,definitionId:itemId,qualityId:qualityOf(def.data),capacity:defaultBagCapacity});
   }else await add(c,characterId,revision,itemId,quantity);
   return {bought:{itemId,quantity}};
  });
 }
 settings(accountId,characterId,{rodId:rod,bait}){
  return this.act(accountId,characterId,async(c,{rules})=>{
   if(!rules.baits.some(b=>b.itemId===bait)||!(await rods(c,characterId)).some(r=>r.id===rod))throw Error('item_unavailable');
   await c.query('UPDATE character_fishing SET rod_id=$2,bait=$3 WHERE character_id=$1',[characterId,rod,bait]);
   return this.view(c,characterId);
  });
 }
 // Przynęty (najwyżej na 12 h) schodzą z plecaka od razu, więc nie da się ich sprzedać w trakcie; niezużyte wracają przy odbiorze.
 start(accountId,characterId){
  return this.act(accountId,characterId,async(c,{rules,angler,session})=>{
   if(session)throw Error(session.finished?'fishing_unclaimed':'fishing_active');
   const {map,near}=await this.here(c,characterId);
   if(!(map?.fishing??[]).some(near))throw Error('fishing_too_far');
   const busy=await c.query("SELECT 1 FROM active_world_battles WHERE character_id=$1 AND status='running' AND encounter_id<>'power-tower:climb' UNION ALL SELECT 1 FROM training_jobs WHERE character_id=$1 AND status='active'",[characterId]);
   if(busy.rowCount)throw Error('fishing_busy');
   const owned=await rods(c,characterId),rod=owned.find(r=>r.id===angler.rod_id)??owned[0];
   if(!rod)throw Error('fishing_no_rod');
   const counts=await bagCounts(c,characterId,rules.baits.map(b=>b.itemId));
   const from=Math.max(0,rules.baits.findIndex(b=>b.itemId===(angler.bait??rules.baits.find(x=>counts.get(x.itemId))?.itemId)));
   const baits=[];let total=0;
   for(const b of rules.baits.slice(from)){
    const count=Math.min(sessionMinutes-total,counts.get(b.itemId)??0);if(!count)continue;
    await take(c,characterId,b.itemId,count);
    baits.push({itemId:b.itemId,count,catchPct:b.catchPct,rarePct:b.rarePct});total+=count;
   }
   if(!total)throw Error('fishing_no_bait');
   const setup={rodLevel:rod.level,catchPct:rules.catchPct[rod.level],rarePct:rules.rarePct[rod.level],fish:rules.fish.map(({rawId,weight})=>({rawId,weight})),shellId};
   await c.query("INSERT INTO fishing_sessions(character_id,rod_id,starts_at,ends_at,setup,state) SELECT $1,$2,t,t+($3::int*interval '1 minute'),$4::jsonb,$5::jsonb FROM (SELECT clock_timestamp() AS t) AS stamp",[characterId,rod.id,total,JSON.stringify(setup),JSON.stringify({processed:0,luck:0,baits,loot:{}})]);
   return this.view(c,characterId);
  });
 }
 stop(accountId,characterId){
  return this.act(accountId,characterId,async(c,{session})=>{
   if(!session)throw Error('fishing_missing');
   if(!session.finished)await c.query('UPDATE fishing_sessions SET ends_at=clock_timestamp() WHERE character_id=$1',[characterId]);
   return this.view(c,characterId);
  });
 }
 // Co się nie mieści w plecaku, zostaje w łowieniu do następnego „Odbierz”.
 claim(accountId,characterId){
  return this.act(accountId,characterId,async(c,{session})=>{
   if(!session)return this.view(c,characterId);
   if(!session.finished)throw Error('fishing_active');
   const loot={...session.state.loot},got={},revision=await revisionId(c);
   for(const b of session.state.baits)if(b.count)bump(loot,b.itemId,b.count);
   const left={};
   for(const [definitionId,quantity] of Object.entries(loot)){
    await c.query('SAVEPOINT fishing_loot');
    try{await add(c,characterId,revision,definitionId,quantity);got[definitionId]=quantity;await c.query('RELEASE SAVEPOINT fishing_loot');}
    catch(e){if(e.message!=='Inventory full')throw e;await c.query('ROLLBACK TO SAVEPOINT fishing_loot');left[definitionId]=quantity;}
   }
   await addRebirthCounter(c,characterId,'miniBalls',got['miniaturowe-smocze-kule']);
   if(Object.keys(left).length)await c.query('UPDATE fishing_sessions SET state=$2::jsonb WHERE character_id=$1',[characterId,JSON.stringify({...session.state,baits:[],loot:left})]);
   else await c.query('DELETE FROM fishing_sessions WHERE character_id=$1',[characterId]);
   return this.view(c,characterId,{claimed:got,waiting:left});
  });
 }
 upgrade(accountId,characterId,{rodId:target,level,operationId}){
  return this.operation(accountId,characterId,operationId,'upgrade:'+target+':'+level,async(c,{rules,session})=>{
   if(session&&!session.finished&&session.rod_id===target)throw Error('fishing_active');
   const rod=(await rods(c,characterId)).find(r=>r.id===target);
   if(!rod||rod.level!==level)throw Error('item_unavailable');
   if(level>=rodMaxLevel)throw Error('fishing_rod_maxed');
   if(rod.points<rules.upgradePoints[level])throw Error('fishing_points');
   const success=this.rng()*100<rules.upgradePct[level],next=success?level+1:Math.max(0,level-1);
   await c.query("UPDATE inventory_items SET upgrade_level=$3,attributes=attributes||'{\"fishPoints\":0}'::jsonb WHERE id=$2 AND character_id=$1",[characterId,target,next]);
   return {upgrade:{success,level:next}};
  });
 }
 // Zabija jedną surową rybę danego gatunku albo (itemId=null) wszystkie surowe.
 kill(accountId,characterId,{itemId,operationId}){
  return this.operation(accountId,characterId,operationId,'kill:'+(itemId??'all'),async(c,{rules})=>{
   const kinds=itemId?rules.fish.filter(f=>f.rawId===itemId):rules.fish,counts=await bagCounts(c,characterId,kinds.map(f=>f.rawId));
   const outcomes=['fish','bones','shell'].map(kind=>({kind,weight:rules.kill[kind]})).filter(r=>r.weight),got={};
   let killed=0;
   for(const f of kinds){
    // shortcut: najwyżej 10000 ryb naraz; resztę zabija kolejne kliknięcie.
    const amount=Math.min(itemId?1:10000,counts.get(f.rawId)??0,10000-killed);if(!amount)continue;
    await take(c,characterId,f.rawId,amount);killed+=amount;
    for(let i=0;i<amount;i++){const {kind}=weighted(outcomes,this.rng);bump(got,kind==='fish'?f.deadId:kind==='bones'?bonesId:shellId);}
   }
   if(!killed)throw Error('fishing_no_item');
   await give(c,characterId,await revisionId(c),got);
   return {killed,got};
  });
 }
 fry(accountId,characterId,{itemId,operationId}){
  return this.operation(accountId,characterId,operationId,'fry:'+itemId,async(c,{rules})=>{
   const kind=rules.fish.find(f=>f.deadId===itemId);
   if(!kind)throw Error('item_unavailable');
   await take(c,characterId,itemId,1);
   await add(c,characterId,await revisionId(c),kind.friedId,1);
   return {fried:kind.friedId};
  });
 }
 open(accountId,characterId,{operationId}){
  return this.operation(accountId,characterId,operationId,'open',async(c,{rules})=>{
   const amount=Math.min(10000,(await bagCounts(c,characterId,[shellId])).get(shellId)??0),got={};
   if(!amount)throw Error('fishing_no_item');
   await take(c,characterId,shellId,amount);
   let empty=0;
   for(let i=0;i<amount;i++){const {itemId}=weighted(rules.shell,this.rng);if(itemId)bump(got,itemId);else empty++;}
   await give(c,characterId,await revisionId(c),got);
   return {opened:amount,empty,got};
  });
 }
}

const uuid='[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const route=new RegExp('^/api/v1/characters/('+uuid+')/fishing(?:/(gift|buy|settings|start|stop|claim|upgrade|kill|fry|open))?$','i');
const itemId=v=>typeof v==='string'&&v.length>0&&v.length<=128;
const count=(v,max)=>Number.isSafeInteger(v)&&v>=1&&v<=max;
const shapes={
 gift:{},start:{},stop:{},claim:{},
 settings:{rodId:isUuid,bait:itemId},
 buy:{itemId,quantity:v=>count(v,1000),price:v=>count(v,1e12),operationId:isUuid},
 upgrade:{rodId:isUuid,level:v=>Number.isSafeInteger(v)&&v>=0&&v<=rodMaxLevel,operationId:isUuid},
 kill:{itemId:v=>v===null||itemId(v),operationId:isUuid},
 fry:{itemId,operationId:isUuid},
 open:{operationId:isUuid}
};
export function parseFishing(action,input){
 const shape=shapes[action];
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==Object.keys(shape).length)return null;
 return Object.entries(shape).every(([key,ok])=>Object.hasOwn(input,key)&&ok(input[key]))?input:null;
}
const conflicts=['travel_active','world_publication_busy','item_unavailable','price_changed','item_operation_conflict','fisher_too_far','fishing_locked','fishing_too_far','fishing_busy','fishing_active','fishing_unclaimed','fishing_missing','fishing_no_rod','fishing_no_bait','fishing_no_item','fishing_points','fishing_rod_maxed'];
const renamed={'Insufficient funds':'not_enough_gold','Inventory full':'inventory_full'};
export function fishingHandler(auth,service){
 const reply=(status,body)=>({status,body});
 return async(req,path)=>{
  const m=route.exec(path);if(!m)return null;
  const [,characterId,action]=m,method=action?'POST':'GET';
  if(req.method!==method)return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:method}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;if(!account)return reply(401,{error:'unauthorized'});
  let input;
  if(action)try{
   const chunks=[];let size=0;
   for await(const chunk of req){size+=chunk.length;if(size>1024)throw Error();chunks.push(chunk);}
   input=parseFishing(action.toLowerCase(),JSON.parse(Buffer.concat(chunks).toString('utf8')));
   if(!input)throw Error();
  }catch{return reply(400,{error:'invalid_request'});}
  try{
   return reply(200,await(action?service[action.toLowerCase()](account.id,characterId,input):service.read(account.id,characterId)));
  }catch(e){
   if(e.message==='not_found')return reply(404,{error:'not_found'});
   if(renamed[e.message])return reply(409,{error:renamed[e.message]});
   if(conflicts.includes(e.message))return reply(409,{error:e.message});
   throw e;
  }
 };
}
