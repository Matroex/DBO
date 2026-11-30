import {legacyDailyRules} from '../src/content/daily-rules.mjs';
import {dailyTasks,dailyTimeZone} from '../src/character/daily-activities.mjs';
import {dashboardDefaults,changeDashboardMetric} from '../src/character/dashboard-metrics.mjs';
import {randomUUID} from 'node:crypto';
export const activityKeys={dashboard:'dboidle_dashboard_v1_',bossDaily:'dboidle_forest_boss_wins_daily_v1_',bossLast:'dboidle_forest_boss_victory_v1_',daily:'dboidle_daily_v1_'};
const fail=()=>{throw Error('legacy_activity_mapping_invalid');};
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
function read(save,key,fallback){
 if(!Object.hasOwn(save,key))return fallback;
 try{if(typeof save[key]==='string'){const x=JSON.parse(save[key]);if(record(x))return x;}}catch{}
 fail();
}
function integer(x,signed=false){
 if(typeof x==='number'&&Number.isSafeInteger(x)&&(signed||x>=0))return String(x);
 if(typeof x==='string'&&/^-?\d{1,40}$/.test(x)&&(signed||BigInt(x)>=0n))return BigInt(x).toString();
 fail();
}
function date(raw){
 if(typeof raw!=='string'||!/^\d{4}-\d{1,2}-\d{1,2}$/.test(raw))fail();
 const [y,m,d]=raw.split('-').map(Number);
 const iso=[String(y).padStart(4,'0'),String(m).padStart(2,'0'),String(d).padStart(2,'0')].join('-');
 if(y<1970||y>9999||!Number.isFinite(Date.parse(iso))||new Date(iso).toISOString().slice(0,10)!==iso)fail();
 return iso;
}
function timestamp(raw){
 const n=Number(integer(raw));
 if(!Number.isSafeInteger(n)||n<0||n>8640000000000000)fail();
 return n;
}
function localDay(ms,timeZone){
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(ms));
 const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return date(p.year+'-'+p.month+'-'+p.day);
}
export function legacyActivities(save,definitions,{now=Date.now()}={}){
 const x=read(save,activityKeys.dashboard,{});
 const fields=[...Object.keys(dashboardDefaults),'bosses','pvpWins','title'];
 if(Object.keys(x).some(k=>!fields.includes(k))||x.title!==undefined&&!['','Brak'].includes(x.title))fail();
 const metrics=Object.fromEntries(Object.keys(dashboardDefaults).map(k=>[k,integer(x[k]??dashboardDefaults[k],k==='fame')]));
 const victories={boss:integer(x.bosses??0),pvp:integer(x.pvpWins??0)};
 const raw=read(save,activityKeys.bossDaily,{});
 const last=Object.hasOwn(save,activityKeys.bossLast)?timestamp(save[activityKeys.bossLast]):0;
 const daily=[];
 if(Object.keys(raw).length||last){
  const rule=definitions.find(d=>d.kind==='combat_rules'&&d.id==='boss_daily')?.data;
  if(!rule||!Number.isSafeInteger(rule.maxWins)||rule.maxWins<1||typeof rule.timeZone!=='string')fail();
  const ledger=Object.hasOwn(raw,'byBoss')?raw.byBoss:{centralForest:{day:raw.day??(last?localDay(last,rule.timeZone):''),used:raw.used??(last?1:0),lastWin:last}};
  if(!record(ledger)||Object.keys(raw).some(k=>!(Object.hasOwn(raw,'byBoss')?['byBoss']:['day','used']).includes(k)))fail();
  for(const [mapId,e] of Object.entries(ledger)){
   if(!record(e)||Object.keys(e).some(k=>!['day','used','lastWin'].includes(k)))fail();
   const used=Number(integer(e.used)),win=timestamp(e.lastWin??0);
   if(!Number.isSafeInteger(used)||used>3||used>rule.maxWins)fail();
   if(!used){if(win)fail();continue;}
   const candidates=definitions.filter(d=>d.kind==='enemy'&&d.data.mode==='boss'&&d.data.mapId===mapId);
   if(candidates.length!==1)fail();
   const day=date(e.day);
   if(win&&localDay(win,rule.timeZone)!==day)fail();
   daily.push({bossId:candidates[0].id,day,used,lastWin:win?new Date(win).toISOString():null});
  }
 }
 const count=daily.reduce((n,r)=>n+BigInt(r.used),0n);
 if(x.bosses===undefined)victories.boss=count.toString();
 else if(BigInt(victories.boss)<count)fail();
 // Preserve today's and historical counters without replaying previously granted rewards.
 const wallet=read(save,'dboidle_dragon_wallet_v1_',{}),state=read(save,activityKeys.daily,{});
 if(Object.keys(wallet).some(k=>!['coins','signs','activityPoints'].includes(k))||
    wallet.signs!==undefined&&(!Array.isArray(wallet.signs)||wallet.signs.length))fail();
 const activityPoints=integer(wallet.activityPoints??0),days=new Map();
 for(const b of daily){
  const row=days.get(b.day)??{day:b.day,kills:'0',bosses:'0',quests:'0',claimedMask:0};
  row.bosses=(BigInt(row.bosses)+BigInt(b.used)).toString();days.set(b.day,row);
 }
 if(Object.keys(state).length){
  if(Object.keys(state).some(k=>!['day','kills','bosses','quests','claimed','points'].includes(k))||
     !Array.isArray(state.claimed)||state.claimed.length!==3||state.claimed.some(v=>typeof v!=='boolean'))fail();
  const day=date(state.day),kills=integer(state.kills),quests=integer(state.quests),rawBoss=BigInt(integer(state.bosses));
  const proven=BigInt(days.get(day)?.bosses??0),bosses=(rawBoss>proven?rawBoss:proven).toString();
  const claimedMask=state.claimed.reduce((n,v,i)=>n|(v?1<<i:0),0);
  if(integer(state.points??0)!==(claimedMask===7?'1':'0')||claimedMask===7&&BigInt(activityPoints)<1n)fail();
  if(dailyTasks({kills,bosses,quests,claimed_mask:claimedMask}).some(t=>t.claimed&&!t.ready))fail();
  days.set(day,{day,kills,bosses,quests,claimedMask});
 }
 // The source uses browser-local dates; refuse future calendar dates rather than shifting them.
 const today=localDay(now,dailyTimeZone);
 if(Object.keys(state).length&&date(state.day)>today)fail();
 return {metrics,victories,daily,activityPoints,activityDays:[...days.values()]};
}
export async function persistLegacyActivities(c,characterId,activity,revisionId){
 for(const [metric,value] of Object.entries(activity.metrics)){
  const delta=BigInt(value)-BigInt(dashboardDefaults[metric]);
  if(delta!==0n)await changeDashboardMetric(c,{characterId,metric,delta,operationId:randomUUID()});
 }
 if(BigInt(activity.victories.boss)||BigInt(activity.victories.pvp))await c.query('INSERT INTO legacy_character_victories(character_id,boss_wins,pvp_wins) VALUES($1,$2,$3)',[characterId,activity.victories.boss,activity.victories.pvp]);
 for(const row of activity.daily)await c.query('INSERT INTO legacy_boss_daily_usage(character_id,boss_id,victory_day,used,last_win) VALUES($1,$2,$3,$4,$5)',[characterId,row.bossId,row.day,row.used,row.lastWin]);
 if(BigInt(activity.activityPoints)>0n)await c.query('INSERT INTO character_daily_activity_totals(character_id,points) VALUES($1,$2)',[characterId,activity.activityPoints]);
 for(const row of activity.activityDays)await c.query('INSERT INTO character_daily_activities(character_id,activity_day,kills,bosses,quests,claimed_mask,reward_revision_id,rules) VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb)',[characterId,row.day,row.kills,row.bosses,row.quests,row.claimedMask,revisionId,JSON.stringify(legacyDailyRules())]);
}
