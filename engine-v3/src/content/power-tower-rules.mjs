import {revisionContent} from './content-cache.mjs';
// Wieża Mocy (task [38]): zasady z kreatora (combat_rules 'power_tower'). Te same wartości startowe wstawia migracja 190.
export const powerTowerRuleId='power_tower';
export const towerStatKeys=['strength','speed','endurance','intelligence','ki'];
export const towerAttackIds=['fala_uderzeniowa','dzialo_ki'];
const combatKeys=[...towerStatKeys,'attack','defense','hp'];
const flat=(value,hp)=>({...Object.fromEntries([...towerStatKeys,'attack','defense'].map(k=>[k,value])),hp});
const wave=powerPct=>({id:'fala_uderzeniowa',level:powerPct>200?5:1,powerPct});
const defaults={maxHours:12,groups:10,groupsEveryFloors:10,mobsPerGroup:3,mob:flat(5,500),boss:flat(20,2000),floorGrowthPct:1,groupGrowthPct:1.1,
 bossHealPct:20,bossHealSeconds:20,bossHiddenDropBonusPct:50,resetZeni:100,zenkaiPerLevel:2,
 techniques:[
  {fromFloor:1,everySeconds:30,attacks:[wave(200)]},
  {fromFloor:501,everySeconds:15,attacks:[wave(200)]},
  {fromFloor:1001,everySeconds:20,attacks:[wave(300)]},
  {fromFloor:1501,everySeconds:10,attacks:[wave(300),{id:'dzialo_ki',level:1,powerPct:300}]}
 ],
 drops:[],rewards:[]};
export const legacyPowerTowerRules=()=>structuredClone(defaults);
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
const need=ok=>{if(!ok)throw Error('invalid_content_definition');};
const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const num=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
const itemId=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(x);
const list=(x,max)=>Array.isArray(x)&&x.length<=max;
const dropRows=rows=>list(rows,100)&&rows.every(r=>record(r)&&itemId(r.itemId)&&int(r.quantity,1,1000000)&&num(r.chancePct,0,100));
export function validatePowerTowerRules(data){
 // Rewizje sprzed [51] nie mają limitu wspinaczki.
 if(record(data))data={maxHours:defaults.maxHours,...data};
 need(record(data)&&Object.keys(data).length===Object.keys(defaults).length&&Object.keys(defaults).every(k=>Object.hasOwn(data,k)));
 need(int(data.maxHours,1,24)&&int(data.groups,1,100)&&int(data.groupsEveryFloors,1,100000)&&int(data.mobsPerGroup,1,3));
 for(const stats of [data.mob,data.boss])need(record(stats)&&Object.keys(stats).length===combatKeys.length&&combatKeys.every(k=>num(stats[k],k==='hp'?1:0,1e12)));
 need(num(data.floorGrowthPct,0,100)&&num(data.groupGrowthPct,0,100)&&num(data.bossHealPct,0,100)&&int(data.bossHealSeconds,1,3600)&&num(data.bossHiddenDropBonusPct,0,10000));
 need(int(data.resetZeni,0,1000000000)&&num(data.zenkaiPerLevel,0,1000));
 need(list(data.techniques,50)&&data.techniques.every(t=>record(t)&&int(t.fromFloor,1,1000000000)&&int(t.everySeconds,1,3600)&&list(t.attacks,10)&&t.attacks.length>0&&t.attacks.every(a=>record(a)&&towerAttackIds.includes(a.id)&&int(a.level,1,5)&&num(a.powerPct,0,100000))));
 need(list(data.drops,200)&&data.drops.every(r=>record(r)&&int(r.fromFloor,1,1000000000)&&int(r.toFloor,r.fromFloor,1000000000)&&dropRows(r.mob)&&dropRows(r.boss)));
 need(list(data.rewards,500)&&data.rewards.every(r=>record(r)&&int(r.floor,1,1000000000)&&int(r.gold,0,1e12)&&int(r.zeni,0,1e9)&&list(r.items,50)&&r.items.every(i=>record(i)&&itemId(i.itemId)&&int(i.quantity,1,4000))));
 need(new Set(data.rewards.map(r=>r.floor)).size===data.rewards.length);
 return structuredClone(data);
}
export function loadPowerTowerRules(c,revisionId=null){
 return revisionContent(c,revisionId,'power-tower-rules',()=>readPowerTowerRules(c,revisionId));
}
async function readPowerTowerRules(c,revisionId){
 const {rows:[row]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=COALESCE($1::uuid,(SELECT id FROM content_revisions WHERE status='published')) AND kind='combat_rules' AND definition_id=$2",[revisionId,powerTowerRuleId]);
 return validatePowerTowerRules(row?.data??legacyPowerTowerRules());
}
export const groupsOnFloor=(rules,floor)=>rules.groups+Math.floor((floor-1)/rules.groupsEveryFloors);
// Piętro: wzrost składany od 1. piętra; grupy rosną tylko w obrębie piętra (boss dostaje sam mnożnik piętra).
export function towerStats(rules,floor,group,boss){
 const factor=Math.pow(1+rules.floorGrowthPct/100,floor-1)*(boss?1:Math.pow(1+rules.groupGrowthPct/100,group));
 const stats=Object.fromEntries(Object.entries(boss?rules.boss:rules.mob).map(([k,v])=>[k,v*factor]));
 stats.hp=Math.round(stats.hp);
 return stats;
}
export const techniqueSchedule=(rules,floor)=>rules.techniques.filter(t=>t.fromFloor<=floor).sort((a,b)=>a.fromFloor-b.fromFloor).at(-1)??null;
