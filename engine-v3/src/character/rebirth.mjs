// [T-008] Odrodzenie: stan strony i jednorazowe odrodzenie (GET/POST /api/v1/characters/:id/rebirth).
import {randomUUID} from 'node:crypto';
import {changeWallet} from '../economy/wallet.mjs';
import {loadPlayerSnapshot} from '../battle/player-snapshot.mjs';
import {dashboardDefaults} from './dashboard-metrics.mjs';
import {assertFreeToFight} from '../battle/world-repository.mjs';
import {powerTowerEncounterId} from '../battle/power-tower.mjs';
import {starterWorldPosition} from '../battle/world-starter-position.mjs';
import {orbAttributes,readOrb,orbPower} from '../inventory/ki-orb.mjs';
import {activeRebirthRules,rebirthCategories,rebirthProgress,statAfterRebirth,wallLevel,pressurePct,wallRemainder,levelsOverWall,treeNodeOpen,treePaths,treeNodeCount,treeLevels,treeLevelCap} from '../content/rebirth-rules.mjs';

export const trainedStats=Object.freeze(['strength','speed','endurance','intelligence','ki']);
async function published(c){
 const {rows}=await c.query("SELECT r.id,d.kind,d.definition_id,d.data FROM content_revisions r JOIN content_definitions d ON d.revision_id=r.id WHERE r.status='published' AND (d.kind='combat_rules' AND d.definition_id='rebirth' OR d.kind='starter_rules' AND d.definition_id='default')");
 return {revisionId:rows[0]?.id,rules:activeRebirthRules(rows.find(r=>r.definition_id==='rebirth')?.data),starter:rows.find(r=>r.kind==='starter_rules')?.data?.stats??{}};
}
// Dorobek od początku postaci (liczniki) i stan na teraz (kategorie state).
async function totals(c,characterId,revisionId,level,wall){
 const {rows:[x]}=await c.query(`SELECT
  (SELECT jsonb_object_agg(metric,value) FROM medal_counters WHERE character_id=$1) AS medals,
  (SELECT jsonb_object_agg(metric,value) FROM character_dashboard_metrics WHERE character_id=$1) AS dashboard,
  (SELECT jsonb_object_agg(metric,value) FROM character_rebirth_counters WHERE character_id=$1) AS own,
  (SELECT level FROM character_spirit_progress WHERE character_id=$1) AS spirit`,[characterId]);
 const {rows:orbItems}=await c.query('SELECT attributes FROM inventory_items WHERE character_id=$1 AND definition_id=ANY($2::text[])',[characterId,Object.keys(orbAttributes)]);
 const orbs=orbItems.map(i=>readOrb(i.attributes));
 // squad: bez włączonej przemiany, żeby nie podbić „Mocy postaci” tuż przed kliknięciem.
 const snapshot=await loadPlayerSnapshot(c,characterId,revisionId,{squad:true});
 const medal=key=>Number(x.medals?.[key]??0),own=key=>Number(x.own?.[key]??0);
 return {
  trainings:Math.floor(medal('train_hours')/60),mobs:medal('kills'),pvmPoints:Number(x.dashboard?.battlePoints??0),
  overLevel:Math.max(0,level-wall),power:Math.round(trainedStats.reduce((sum,k)=>sum+Number(snapshot.attributes[k]??0),0)),
  pvpWins:medal('pvp_wins'),fame:Math.max(0,Number(x.dashboard?.fame??dashboardDefaults.fame)-Number(dashboardDefaults.fame)),crafted:own('crafted'),worldBosses:own('worldBosses'),plus9:own('plus9'),
  loot:medal('loot_items'),miniBalls:own('miniBalls'),
  orbLevel:Math.max(0,...orbs.map(o=>o.level)),orbPower:Math.max(0,...orbs.map(orbPower)),
  spirit:Number(x.spirit??0),frags:own('frags'),fish:own('fish'),towerFloors:own('towerFloors')
 };
}
const sinceBaseline=(all,baselines)=>Object.fromEntries(rebirthCategories.map(c=>[c.id,c.state?all[c.id]:all[c.id]-Number(baselines?.[c.id]??0)]));

async function state(c,characterId,{lock=false}={}){
 const {revisionId,rules,starter}=await published(c);
 if(!rules)return null;
 const {rows:[hero]}=await c.query('SELECT level FROM characters WHERE id=$1',[characterId]);
 const {rows:[row]}=await c.query('SELECT count,points,bonuses,baselines,tree_path,tree_nodes,tree_spent,tree_levels,tree_auto FROM character_rebirth WHERE character_id=$1'+(lock?' FOR UPDATE':''),[characterId]);
 const count=row?.count??0,wall=wallLevel(rules,count),all=await totals(c,characterId,revisionId,hero.level,wall);
 const progress=rebirthProgress(rules,count,sinceBaseline(all,row?.baselines));
 const {rows}=await c.query("SELECT stat_id,value FROM character_stats WHERE character_id=$1 AND stat_id IN ('strength','speed','endurance','intelligence','ki','divineKi')",[characterId]);
 const current=Object.fromEntries(rows.map(r=>[r.stat_id,Number(r.value)]));
 const after={...current};
 for(const key of trainedStats)if(current[key]!==undefined)after[key]=statAfterRebirth(current[key],Number(starter[key]??0),progress.removalPct);
 return {rules,all,progress,row,view:{enabled:true,count,maxRebirths:rules.maxRebirths,level:hero.level,wall,wallStep:rules.wallStep,
  canRebirth:hero.level>=wall&&count<rules.maxRebirths,points:row?.points??0,bonuses:row?.bonuses??{},
  tree:{free:row?row.points-row.tree_spent:0,path:row?.tree_path??null,levels:treeLevels(row?.tree_nodes,row?.tree_levels),auto:row?.tree_auto??true,levelsPerRebirth:rules.tree.levelsPerRebirth,kiRules:rules.tree.kiRules,resetZeni:rules.tree.resetZeni,paths:rules.tree.paths},
  readiness:progress.readiness,removalPct:progress.removalPct,categories:progress.categories,stats:{current,after},
  expBonusPct:rules.expBonusPct*count,nextExpBonusPct:rules.expBonusPct*(count+1),
  pressurePct:pressurePct(rules,count,hero.level),expPenaltyPct:(1-wallRemainder(rules,levelsOverWall(rules,count,hero.level)))*100}};
}

// Kod odmowy mówi, co konkretnie dokończyć. Blokuje tylko to, co gracz może zamknąć: sesji wspinaczek i minigier
// z questów ani kolejki treningu bez trwającego treningu nic nie musi kasować, więc ich nie liczymy.
async function busyReason(c,characterId,code){
 if(code!=='activity_busy'&&code!=='world_battle_busy')return code;
 const {rows:[x]}=await c.query(`SELECT (SELECT kind FROM training_jobs WHERE character_id=$1 AND status='active' ORDER BY kind LIMIT 1) AS job,
  (SELECT encounter_id FROM active_world_battles WHERE character_id=$1 AND status='running') AS battle`,[characterId]);
 if(code==='world_battle_busy')return x.battle===powerTowerEncounterId?'rebirth_tower_battle':'rebirth_battle';
 return x.job?x.job==='spirit'?'rebirth_spirit':'rebirth_training':'rebirth_travel';
}

export class RebirthService{
 constructor(pool){this.pool=pool;}
 async run(accountId,characterId,fn){
  const c=await this.pool.connect();
  try{
   await c.query('BEGIN');
   await c.query('SELECT pg_advisory_xact_lock_shared(21472040)');
   const own=await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2 AND deleted_at IS NULL FOR UPDATE',[characterId,accountId]);
   if(!own.rowCount)throw Error('not_found');
   const result=await fn(c);
   await c.query('COMMIT');return result;
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 async read(accountId,characterId){
  // Wyłączony system: bez blokady wiersza postaci przy każdym pytaniu klienta.
  if(!(await published(this.pool)).rules){
   const own=await this.pool.query('SELECT 1 FROM characters WHERE id=$1 AND account_id=$2 AND deleted_at IS NULL',[characterId,accountId]);
   if(!own.rowCount)throw Error('not_found');
   return {enabled:false};
  }
  return this.run(accountId,characterId,async c=>(await state(c,characterId))?.view??{enabled:false});
 }
 // expectedCount: podwójne kliknięcie czeka na blokadę postaci i widzi już nowy licznik, więc nie odradza drugi raz.
 rebirth(accountId,characterId,expectedCount){
  return this.run(accountId,characterId,async c=>{
   try{await assertFreeToFight(c,characterId);}
   catch(e){throw Error(await busyReason(c,characterId,e.message),{cause:e});}
   const now=await state(c,characterId,{lock:true});
   if(!now)throw Error('rebirth_disabled');
   const {view,progress,all}=now,count=view.count;
   if(count!==expectedCount)throw Error('rebirth_conflict');
   if(!view.canRebirth)throw Error('rebirth_locked');
   const {rows:[loot]}=await c.query('SELECT encounter_id FROM active_world_battles WHERE character_id=$1 AND loot_pending LIMIT 1',[characterId]);
   if(loot)throw Error(loot.encounter_id===powerTowerEncounterId?'rebirth_tower_loot':'rebirth_loot');
   for(const key of trainedStats)if(view.stats.after[key]!==undefined)await c.query('UPDATE character_stats SET value=$3 WHERE character_id=$1 AND stat_id=$2',[characterId,key,view.stats.after[key]]);
   await c.query('UPDATE characters SET level=1,experience=0,state_version=state_version+1 WHERE id=$1',[characterId]);
   const points=progress.categories.reduce((sum,x)=>sum+x.points,0),bonuses={...view.bonuses};
   for(const x of progress.categories)bonuses[x.id]=Math.round(((bonuses[x.id]??0)+x.bonusPct)*1000)/1000;
   await c.query('INSERT INTO character_rebirths(character_id,number,level,removal_pct,categories,stats_before) VALUES($1,$2,$3,$4,$5,$6)',
    [characterId,count+1,view.level,progress.removalPct,JSON.stringify(progress.categories),JSON.stringify(view.stats.current)]);
   await c.query('INSERT INTO character_rebirth(character_id,count,points,bonuses,baselines) VALUES($1,$2,$3,$4,$5) ON CONFLICT(character_id) DO UPDATE SET count=EXCLUDED.count,points=EXCLUDED.points,bonuses=EXCLUDED.bonuses,baselines=EXCLUDED.baselines',
    [characterId,count+1,view.points+points,JSON.stringify(bonuses),JSON.stringify(all)]);
   await c.query("UPDATE character_world_location SET map_id=$2,position_x=$3,position_y=$4,position_at=clock_timestamp(),encounter_zone=NULL WHERE character_id=$1 AND map_id<>'kwatera'",
    [characterId,starterWorldPosition.mapId,starterWorldPosition.x,starterWorldPosition.y]);
   return (await state(c,characterId))?.view;
  });
 }
 // Poziom węzła (kolejny węzeł otwiera 1. poziom poprzedniego) albo reset za Zeni.
 // auto: level 1/0 włącza lub wyłącza samoczynne umiejętności na mapie.
 // level: poziom (przy resecie: suma poziomów) widziany przez gracza, więc podwójne kliknięcie nie kupi dwóch.
 tree(accountId,characterId,{action,path,node,level}){
  return this.run(accountId,characterId,async c=>{
   const now=await state(c,characterId,{lock:true});
   if(!now)throw Error('rebirth_disabled');
   const {rules,row}=now;
   if(!row)throw Error('rebirth_locked');
   if(row.tree_path&&row.tree_path!==path)throw Error('tree_path_locked');
   const levels=treeLevels(row.tree_nodes,row.tree_levels),total=levels.reduce((a,b)=>a+b,0);
   if(action==='unlock'){
    const target=rules.tree.paths[path][node];
    if(levels[node]!==level)throw Error('rebirth_conflict');
    if(!treeNodeOpen(target)||node&&!levels[node-1]||level>=treeLevelCap(target,row.count,rules.tree.levelsPerRebirth))throw Error('tree_node_closed');
    if(row.points-row.tree_spent<target.cost)throw Error('tree_points');
    levels[node]++;
    await c.query('UPDATE character_rebirth SET tree_path=$2,tree_nodes=$3,tree_spent=tree_spent+$4,tree_levels=$5 WHERE character_id=$1',[characterId,path,levels.filter(Boolean).length,target.cost,levels]);
   }else if(action==='auto'){
    await c.query('UPDATE character_rebirth SET tree_auto=$2 WHERE character_id=$1',[characterId,level===1]);
   }else{
    if(total!==level)throw Error('rebirth_conflict');
    if(!total||!rules.tree.resetZeni)throw Error('tree_node_closed');
    try{await changeWallet(c,{characterId,currencyId:'zeni',delta:-BigInt(rules.tree.resetZeni),operationId:randomUUID(),reason:'rebirth_tree_reset'});}
    catch(e){throw e.message==='Insufficient funds'?Error('insufficient_funds'):e;}
    await c.query("UPDATE character_rebirth SET tree_nodes=0,tree_spent=0,tree_levels='{}' WHERE character_id=$1",[characterId]);
   }
   await c.query('UPDATE characters SET state_version=state_version+1 WHERE id=$1',[characterId]);
   return (await state(c,characterId))?.view;
  });
 }
}

const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/rebirth(\/tree)?$/i;
const reply=(status,body)=>({status,body});
const conflicts=['rebirth_disabled','rebirth_conflict','rebirth_locked','rebirth_training','rebirth_spirit','rebirth_travel','rebirth_battle','rebirth_tower_battle','rebirth_loot','rebirth_tower_loot','tree_path_locked','tree_node_closed','tree_points','insufficient_funds'];
const whole=n=>Number.isSafeInteger(n)&&n>=0;
const validCount=x=>Object.keys(x).length===1&&whole(x.expectedCount);
const validTree=x=>Object.keys(x).length===4&&['unlock','reset','auto'].includes(x.action)&&treePaths.some(([id])=>id===x.path)&&whole(x.node)&&x.node<treeNodeCount&&whole(x.level)&&(x.action!=='auto'||x.level<=1);
async function readBody(req,valid){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
 const chunks=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>256)throw Error();chunks.push(chunk);}
 const x=JSON.parse(Buffer.concat(chunks).toString('utf8'));
 if(!x||!valid(x))throw Error();
 return x;
}
export function rebirthHandler(auth,service){
 return async(req,path)=>{
  const [,id,tree]=pattern.exec(path)??[];if(!id)return null;
  const allow=tree?'POST':'GET, POST';
  if(!allow.split(', ').includes(req.method))return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:allow}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;if(!account)return reply(401,{error:'unauthorized'});
  let body;
  if(req.method==='POST')try{body=await readBody(req,tree?validTree:validCount);}catch{return reply(400,{error:'invalid_request'});}
  try{return reply(200,await(tree?service.tree(account.id,id,body):req.method==='POST'?service.rebirth(account.id,id,body.expectedCount):service.read(account.id,id)));}
  catch(e){
   if(e.message==='not_found')return reply(404,{error:'not_found'});
   if(conflicts.includes(e.message))return reply(409,{error:e.message});
   throw e;
  }
 };
}
