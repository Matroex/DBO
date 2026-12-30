// Grupowi („światowi”) World Bossy: stoją w jednym miejscu, co rundę sami biją każdego, kto stoi na ich polu,
// a po śmierci dzielą łup według obrażeń. Wszystko liczy serwer (timer w server.mjs).
import {eligibleMaps,makeBossPath,rollBossLoot} from './world-boss.mjs';
import {buildWorldContext} from './world-adapters.mjs';
import {materializeWorldLoot,mergeWorldLoot} from './world-rewards.mjs';
import {loadWorldSettings} from './world-settings.mjs';
import {restoreVitals,saveVitals} from '../character/current-vitals.mjs';
import {currentVitalsNow} from '../character/vitals-regen.mjs';
import {addMedalProgress} from '../character/medals.mjs';
import {addRebirthCounter} from '../character/rebirth-counters.mjs';
import {isParticleDrop,particleIdOf,addParticles} from '../character/particles.mjs';
import {advanceLootQuests} from '../content/quest-service.mjs';
import {grantItem,defaultBagCapacity} from '../inventory/repository.mjs';
import {validateGroupBosses} from '../content/world-boss-rules.mjs';
import {memoizeReads} from '../db/read-memo.mjs';
import {loadChestRules,rollBossChests,rollChestDrops} from '../content/chest-rules.mjs';
import {dropCardRules,rollCardDrop} from '../content/card-rules.mjs';
import {chanceWords} from '../content/chance-words.mjs';
import {loadEffects,effectsAt} from '../character/dragon-shop.mjs';
import {heroWorldAttack,enemyWorldAttack,enemyWorldTurn} from '../../dist/domain/world-attacks.js';
import {autoBeans} from '../../dist/domain/world-effects.js';

const hour=3600000,pathLength=2000;
const beanIds={red:'zen-bean-red',blue:'zen-bean-blue'};
const round=n=>Math.round(n*100000)/100000;

const published=async c=>(await c.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0]?.id;
export async function loadGroupBossRules(c,revisionId){
 const {rows:[row]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='group_bosses'",[revisionId]);
 return row?validateGroupBosses(row.data):{bosses:[]};
}
async function transaction(pool,work){
 const c=await pool.connect();
 try{await c.query('BEGIN');const result=await work(c);await c.query('COMMIT');return result;}
 catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
// Liczba sztuk łupu dla udziału w obrażeniach; od 1% zawsze co najmniej jedna.
export const lootCount=(pool,damage,total)=>{
 if(!(damage>0&&total>0))return 0;
 const share=damage/total;
 return Math.max(share>=.01-1e-9?1:0,Math.floor(pool*share+1e-9));
};

async function spawn(c,catalog,boss,revisionId,now,random){
 const maps=(await eligibleMaps(c,catalog)).filter(m=>!boss.maps.length||boss.maps.includes(m.id));
 const target=maps[Math.floor(random()*maps.length)];
 const path=target&&makeBossPath(target,pathLength,random);
 if(!path)return;
 const [x,y]=path[Math.floor(random()*path.length)];
 const roundMs=boss.roundSeconds*1000;
 const spec={name:boss.name,image:boss.image,level:boss.level,stats:boss.stats,loot:boss.loot,pool:boss.pool,roundMs,respawnMs:boss.respawnHours*hour,revisionId};
 await c.query(`UPDATE group_boss_state SET cycle=cycle+1,map_id=$2,x=$3,y=$4,hp=$5,max_hp=$5,leaves_at=$6,available_at=0,next_round_at=$7,spec=$8::jsonb WHERE boss_id=$1`,
  [boss.id,target.id,x,y,boss.stats.hp,Math.round(now+boss.standHours*hour),now+roundMs,JSON.stringify(spec)]);
}
const vanish=(c,bossId,availableAt)=>c.query('UPDATE group_boss_state SET map_id=NULL,spec=NULL,hp=0,available_at=$2 WHERE boss_id=$1',[bossId,Math.round(availableAt)]);

async function reward(c,state,random){
 const {rows}=await c.query('SELECT character_id,damage FROM group_boss_damage WHERE boss_id=$1 AND cycle=$2 AND damage>0 ORDER BY character_id',[state.boss_id,state.cycle]);
 const total=rows.reduce((n,r)=>n+r.damage,0),spec=state.spec;
 for(const r of rows){
  const items=[];
  for(const drop of rollBossLoot(spec.loot,lootCount(spec.pool,r.damage,total),random)){
   const old=items.find(i=>i.itemId===drop.itemId);
   if(old)old.quantity+=drop.quantity;else items.push({...drop});
  }
  // Ukryte szkatułki i klucze: każdy z udziałem w łupie losuje je raz, jak przy zwykłym bossie.
  if(lootCount(spec.pool,r.damage,total)){
   const chests=await loadChestRules(c,spec.revisionId);
   const hidden=effectsAt(await loadEffects(c,r.character_id),Date.now()).premiumDrop;
   items.push(...rollChestDrops(chests,hidden,random),...rollBossChests(chests,state.boss_id,random),...rollCardDrop(await dropCardRules(c,spec.revisionId),hidden,random));
  }
  if(items.length)await c.query(`INSERT INTO group_boss_rewards(boss_id,cycle,character_id,boss_name,revision_id,items,damage_pct)
   VALUES($1,$2,$3,$4,$5,$6::jsonb,$7) ON CONFLICT DO NOTHING`,[state.boss_id,state.cycle,r.character_id,spec.name,spec.revisionId,JSON.stringify(items),100*r.damage/total]);
 }
 await c.query('DELETE FROM group_boss_damage WHERE boss_id=$1',[state.boss_id]);
}

const effectFields=['turn','charge','gathered','gatheredAt','regenHp','regenKi','reduce','evade','shield','shieldTurns','techShield','techShieldTurns','counter','passive','passiveId','passiveStarted','revived','kiAwake','kiUsed','kiOverload','windUsed','backlash','endCharge','frenzy','surge','twin','landed','rage','burst','swings','perfect','insight','mirrored','lastThought'];
export const keptEffects=hero=>Object.fromEntries(effectFields.flatMap(k=>hero[k]===undefined?[]:[[k,hero[k]]]));

// Jedna postać w rundzie: regeneracja z minionego czasu, fasolki, jeden jej cios i jeden cios bossa.
async function fight(c,state,boss,characterId,revisionId,now,random){
 const settings=await loadWorldSettings(c,characterId);
 const {rows:[mine]}=await c.query('SELECT damage,down,next_wave_at,effects FROM group_boss_damage WHERE boss_id=$1 AND cycle=$2 AND character_id=$3',[state.boss_id,state.cycle,characterId]);
 const stats=state.spec.stats;
 const battle={mode:'boss',shared:true,settings,worldBoss:{stats},
  // [40c] Efekty technik trwają przez rundy; poległy zaczyna od zera.
  hero:{...(mine?.down?null:mine?.effects?.hero),hp:0,ki:0,nextWaveAt:Number(mine?.next_wave_at??0),waveEnabled:settings.waveEnabled,techniqueId:settings.techniqueId??'fala_uderzeniowa'},
  enemies:[{id:'groupboss:'+state.boss_id,hp:boss.hp,max:state.max_hp,speed:stats.speed,intelligence:stats.intelligence,stunResistancePct:0,stunnedUntil:0,bleedTicks:0,bleedDamage:0,nextBleedAt:null,fx:mine?.down?undefined:mine?.effects?.enemy}]};
 const context=await buildWorldContext(c,battle,{character_id:characterId,revision_id:revisionId},random);
 const hero=battle.hero,enemy=battle.enemies[0];
 const vitals=await currentVitalsNow(c,characterId,revisionId,context.snapshot,restoreVitals);
 hero.hp=vitals.hp;hero.ki=vitals.ki;
 // Poległy wraca dopiero po pełnym wyleczeniu.
 if(mine?.down&&hero.hp<hero.maxHp)return;
 const {rows:bag}=await c.query('SELECT id,definition_id,quantity FROM inventory_items WHERE character_id=$1 AND bag_slot IS NOT NULL AND definition_id=ANY($2::text[]) ORDER BY bag_slot FOR UPDATE',[characterId,Object.values(beanIds)]);
 const used=new Map();
 const consume=color=>{
  const item=bag.find(i=>i.definition_id===beanIds[color]&&BigInt(i.quantity)>0n);
  if(!item)return false;item.quantity=(BigInt(item.quantity)-1n).toString();used.set(item.id,item.quantity);return true;
 };
 // Zielona fasolka przyspiesza ataki, a tu atak jest jeden na rundę, więc jej nie zużywamy.
 const beans=()=>autoBeans(hero,now,{...context.beans,green:false},consume,context.beanRules);
 beans();
 // storySoldier wyłącza ogłuszenie i krwawienie: nie miałyby kiedy działać między rundami.
 const attack=heroWorldAttack(context.combat,context.techniques,hero,[enemy],now,(e,wave)=>context.outgoing(e,wave),random,{boss:true,storySoldier:true,guardian:false,noControl:true,sharedHp:true});
 let dealt=attack.results.reduce((n,h)=>n+h.actual,0)+(attack.counter?.damage??0);
 const turn=enemy.hp>0?enemyWorldTurn(enemy):null;
 dealt+=turn?.bleed??0;
 if(enemy.hp>0){
  const input=context.incoming(enemy);
  enemyWorldAttack(context.combat,hero,{...input,attack:input.attack*(1-(turn?.weaken??0)/100)},random,{boss:true,monsterReductionPct:context.monsterReductionPct,bossReductionPct:context.bossReductionPct,special:false});
  beans();
 }
 const down=hero.hp<=0;
 // HP 0 gra traktuje jak „wylecz do pełna”, dlatego poległy zostaje z 1 HP.
 await saveVitals(c,characterId,{...hero,hp:down?1:hero.hp});
 for(const [id,qty] of used){
  if(qty==='0')await c.query('DELETE FROM inventory_items WHERE id=$1 AND character_id=$2',[id,characterId]);
  else await c.query('UPDATE inventory_items SET quantity=$2 WHERE id=$1 AND character_id=$3',[id,qty,characterId]);
 }
 await c.query(`INSERT INTO group_boss_damage(boss_id,cycle,character_id,damage,down,next_wave_at,effects) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)
  ON CONFLICT(boss_id,cycle,character_id) DO UPDATE SET damage=group_boss_damage.damage+excluded.damage,down=excluded.down,next_wave_at=excluded.next_wave_at,effects=excluded.effects`,
  [state.boss_id,state.cycle,characterId,dealt,down,hero.nextWaveAt,JSON.stringify({hero:keptEffects(hero),enemy:enemy.fx})]);
 boss.hp=round(enemy.hp);
}

// Najwyżej jedna runda na wywołanie, więc po przerwie serwera nie ma zaległych minut.
async function fightRound(c,state,now,random,onError){
 const {rows}=await c.query(`SELECT h.id FROM character_world_location l JOIN characters h ON h.id=l.character_id
  WHERE l.map_id=$1 AND floor(l.position_x/32)=$2 AND floor(l.position_y/32)=$3 AND h.deleted_at IS NULL ORDER BY h.id FOR UPDATE OF h`,
  [state.map_id,Math.floor(state.x/32),Math.floor(state.y/32)]);
 const boss={hp:state.hp},revisionId=await published(c);
 // shortcut: wszyscy w jednej transakcji, jeden po drugim; przy setkach postaci na polu podzielić na porcje.
 const db=memoizeReads(c);
 for(const {id} of rows){
  if(boss.hp<=0)break;
  if((await c.query('SELECT group_boss_busy($1) AS busy',[id])).rows[0].busy)continue;
  const before=boss.hp;
  await c.query('SAVEPOINT fighter');
  // Błąd u jednej postaci nie może zatrzymać bossa dla pozostałych.
  try{await fight(db,state,boss,id,revisionId,now,random);await c.query('RELEASE SAVEPOINT fighter');}
  catch(error){boss.hp=before;await c.query('ROLLBACK TO SAVEPOINT fighter');onError(error,id);}
 }
 if(boss.hp<=0){
  await reward(c,state,random);
  await vanish(c,state.boss_id,now+state.spec.respawnMs);
  return;
 }
 const step=state.spec.roundMs,next=Number(state.next_round_at)+step;
 await c.query('UPDATE group_boss_state SET hp=$2,next_round_at=$3 WHERE boss_id=$1',[state.boss_id,boss.hp,next>now?next:now+step]);
}

// Pojawienie, zniknięcie i runda walki każdego bossa; każdy w osobnej transakcji z blokadą jego wiersza.
export async function tickGroupBosses(pool,catalog,{now=Date.now(),random=Math.random,onError=error=>console.error('Group boss failed',error.message)}={}){
 const revisionId=await published(pool);
 if(!revisionId)return;
 const rules=await loadGroupBossRules(pool,revisionId);
 const ids=rules.bosses.map(b=>b.id);
 await pool.query('DELETE FROM group_boss_state WHERE NOT boss_id=ANY($1::text[])',[ids]);
 for(const boss of rules.bosses){
  try{
   await pool.query('INSERT INTO group_boss_state(boss_id) VALUES($1) ON CONFLICT DO NOTHING',[boss.id]);
   await transaction(pool,async c=>{
    const {rows:[state]}=await c.query('SELECT * FROM group_boss_state WHERE boss_id=$1 FOR UPDATE',[boss.id]);
    if(!state)return;
    if(state.map_id&&now>=Number(state.leaves_at)){
     await c.query('DELETE FROM group_boss_damage WHERE boss_id=$1',[boss.id]);
     const availableAt=Number(state.leaves_at)+state.spec.respawnMs;
     await vanish(c,boss.id,availableAt);
     state.map_id=null;state.available_at=availableAt;
    }
    if(!state.map_id){if(now>=Number(state.available_at))await spawn(c,catalog,boss,revisionId,now,random);}
    else if(now>=Number(state.next_round_at))await fightRound(c,state,now,random,onError);
   });
  }catch(error){onError(error);}
 }
}
export function startGroupBossWorker(pool,catalog,{intervalMs=5000}={}){
 let stopped=false,pending=null;
 const tick=()=>{if(stopped||pending)return;pending=tickGroupBosses(pool,catalog).catch(error=>console.error('Group boss failed',error.message)).finally(()=>{pending=null;});};
 const timer=setInterval(tick,intervalMs);timer.unref();tick();
 return async()=>{stopped=true;clearInterval(timer);await pending;};
}

// Bossowie stojący na mapie: do rysowania i panelu na polu.
export async function groupBossesOnMaps(pool){
 const {rows}=await pool.query('SELECT boss_id,map_id,x,y,hp,max_hp,leaves_at,spec FROM group_boss_state WHERE map_id IS NOT NULL ORDER BY boss_id');
 return rows.filter(r=>Number(r.leaves_at)>Date.now()).map(r=>({id:r.boss_id,mapId:r.map_id,x:r.x,y:r.y,hp:r.hp,maxHp:r.max_hp,name:r.spec.name,image:r.spec.image,level:r.spec.level,stats:r.spec.stats}));
}

// Zakładka „Światowe World Bossy”: bossowie z kreatora i nieodebrane nagrody postaci.
export async function groupBossBoard(pool,catalog,characterId,{now=Date.now()}={}){
 const revisionId=await published(pool),rules=await loadGroupBossRules(pool,revisionId);
 const names=new Map((await catalog.loadMaps(pool)).map(m=>[m.id,m.name??m.id]));
 const states=new Map((await pool.query('SELECT boss_id,cycle,map_id,hp,max_hp,leaves_at,available_at,spec FROM group_boss_state')).rows.map(r=>[r.boss_id,r]));
 const rewards=(await pool.query('SELECT boss_id,cycle,boss_name,items,damage_pct FROM group_boss_rewards WHERE character_id=$1 AND claimed_at IS NULL ORDER BY created_at',[characterId])).rows;
 const damage=new Map((await pool.query('SELECT d.boss_id,d.damage FROM group_boss_damage d JOIN group_boss_state s ON s.boss_id=d.boss_id AND s.cycle=d.cycle WHERE d.character_id=$1',[characterId])).rows.map(r=>[r.boss_id,r.damage]));
 const ids=[...new Set([...rules.bosses.flatMap(b=>b.loot),...[...states.values()].flatMap(s=>s.spec?.loot??[]),...rewards.flatMap(r=>r.items)].map(r=>r.itemId))];
 const items=new Map((await pool.query("SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id=ANY($2::text[])",[revisionId,ids])).rows.map(r=>[r.definition_id,r.data]));
 const item=id=>({name:items.get(id)?.name??id,image:items.get(id)?.image??null});
 const word=await chanceWords(pool,revisionId);
 return {bosses:rules.bosses.map(boss=>{
  const s=states.get(boss.id),alive=!!s?.map_id&&Number(s.leaves_at)>now;
  // Stojący boss ma to, z czym się pojawił; po zmianie w kreatorze nowe wartości dostanie przy następnym pojawieniu.
  const spec=alive?s.spec:boss,loot=spec.loot,total=loot.reduce((n,r)=>n+r.weight,0);
  const respawnAt=alive?0:s?.map_id?Number(s.leaves_at)+s.spec.respawnMs:Number(s?.available_at??0);
  return {id:boss.id,name:spec.name,image:spec.image,level:spec.level,
   mapId:alive?s.map_id:null,mapName:alive?names.get(s.map_id)??s.map_id:null,
   hp:alive?s.hp:null,maxHp:alive?s.max_hp:null,leavesMs:alive?Number(s.leaves_at)-now:0,respawnMs:Math.max(0,respawnAt-now),
   damagePct:alive?100*(damage.get(boss.id)??0)/s.max_hp:0,
   pool:spec.pool,loot:loot.map(r=>({...item(r.itemId),quantity:r.quantity,word:word(100*loot.reduce((n,x)=>n+(x.itemId===r.itemId?x.weight:0),0)/total,r.itemId,'groupboss:'+boss.id)}))};
 }),rewards:rewards.map(r=>({bossId:r.boss_id,cycle:Number(r.cycle),name:r.boss_name,damagePct:r.damage_pct,items:r.items.map(i=>({...item(i.itemId),quantity:i.quantity}))}))};
}

// „Odbierz”: oznaczenie i wydanie przedmiotów w jednej transakcji, więc nie da się odebrać dwa razy.
export async function claimGroupBossReward(pool,{characterId,accountId,bossId,cycle}){
 return transaction(pool,async c=>{
  if(!(await c.query('SELECT 1 FROM characters WHERE id=$1 AND account_id=$2 AND deleted_at IS NULL FOR UPDATE',[characterId,accountId])).rowCount)throw Error('not_found');
  const {rows:[row]}=await c.query(`UPDATE group_boss_rewards SET claimed_at=clock_timestamp() WHERE boss_id=$1 AND cycle=$2 AND character_id=$3 AND claimed_at IS NULL
   RETURNING revision_id,items,(extract(epoch FROM created_at)*1000)::float8 AS at`,[bossId,cycle,characterId]);
  if(!row)throw Error('group_boss_no_reward');
  const loot=[];
  mergeWorldLoot(loot,await materializeWorldLoot(c,{character_id:characterId,revision_id:row.revision_id},row.items,row.at));
  const taken=[];
  for(const entry of loot){
   if(isParticleDrop(entry.definitionId)){await addParticles(c,characterId,particleIdOf(entry.definitionId),entry.quantity);continue;}
   for(let left=entry.quantity;left>0;left-=1000000)await grantItem(c,{characterId,revisionId:row.revision_id,definitionId:entry.definitionId,qualityId:entry.qualityId,quantity:Math.min(left,1000000),capacity:defaultBagCapacity});
   taken.push(entry);
  }
  await addMedalProgress(c,characterId,'loot_items',taken.reduce((n,i)=>n+i.quantity,0));
  await addRebirthCounter(c,characterId,'miniBalls',taken.filter(i=>i.definitionId==='miniaturowe-smocze-kule').reduce((n,i)=>n+i.quantity,0));
  await advanceLootQuests(c,characterId,taken.map(i=>i.definitionId));
 });
}

const route=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/group-bosses(\/claim)?$/i;
export function groupBossHandler(auth,pool,catalog){
 return async(req,path)=>{
  const m=route.exec(path);if(!m)return null;
  const [,characterId,claim]=m,reply=(status,body,headers)=>({status,body,headers});
  const method=claim?'POST':'GET';
  if(req.method!==method)return reply(405,{error:'method_not_allowed'},{Allow:method});
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return reply(401,{error:'unauthorized'});
  if(!(await pool.query('SELECT 1 FROM characters WHERE id=$1 AND account_id=$2 AND deleted_at IS NULL',[characterId,account.id])).rowCount)return reply(404,{error:'not_found'});
  if(claim){
   let input;
   try{
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
    const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>512)throw Error();chunks.push(chunk);}
    input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(typeof input?.bossId!=='string'||!Number.isSafeInteger(input.cycle))throw Error();
   }catch{return reply(400,{error:'invalid_request'});}
   try{await claimGroupBossReward(pool,{characterId,accountId:account.id,bossId:input.bossId,cycle:input.cycle});}
   catch(e){
    if(e.message==='group_boss_no_reward')return reply(409,{error:e.message});
    if(e.message==='Inventory full')return reply(409,{error:'inventory_full'});
    throw e;
   }
  }
  return reply(200,await groupBossBoard(pool,catalog,characterId));
 };
}
