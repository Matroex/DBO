// Player-facing, read-only projection of the current published catalog.
import {catalogContent,publishedRevisionId} from './content-cache.mjs';
import {buildKnowledge,slotLabels} from './knowledge-index.mjs';
import {bonusDepartments} from './knowledge-bonuses.mjs';
import {loadEnemyStatRules,enemyStats} from '../battle/enemy-stats.mjs';
import {mobRewardXp,validateMobXpRules} from '../../dist/domain/mob-rewards.js';
import {fitsItemRace} from '../client/item-categories.mjs';
import {ownValue} from '../../dist/domain/own.js';

const reply=(status,body)=>({status,body});
const size=30;
const sections={item:'items',enemy:'enemies',common:'common',race:'races',technique:'techniques',bonus:'bonuses'};
// Kolejność tu to kolejność miejsc w dziale.
const slotOrder=Object.keys(slotLabels);
const departments=['bronie','zbroje','bizuteria','materialy','inne'];
const enemyModes=['mob','boss','worldboss','groupboss'];
const itemSet=x=>x.category==='pvp'?'pvp':'pvm';

// Dział przedmiotów: najpierw zestaw (zwykłe albo PvP), potem miejsce w ekwipunku, żeby na ekranie było mało naraz.
function department(items,dept,wantedSet,wantedSlot){
 const inDept=items.filter(x=>x.dept===dept),sets=['pvm','pvp'].filter(s=>inDept.some(x=>itemSet(x)===s));
 const set=sets.includes(wantedSet)?wantedSet:sets[0]??'pvm';
 const inSet=inDept.filter(x=>itemSet(x)===set);
 const present=[...new Set(inSet.map(x=>x.slot))].sort((a,b)=>slotOrder.indexOf(a)-slotOrder.indexOf(b));
 const slot=present.includes(wantedSlot)?wantedSlot:present[0]??'';
 return {entries:inSet.filter(x=>x.slot===slot),facets:{dept,set,slot,sets,slots:present.map(id=>({id,label:ownValue(slotLabels,id)??id}))}};
}
const noXpBonuses={guildEducation:0,gearExpPct:0,spiritExp:0,skillMobPct:0,gearMobPct:0,skillDoublePct:0,gearDoublePct:0,chipDoublePct:0};

// Liczby potwora bez premii gracza; doświadczenie moba jak dla postaci na jego poziomie.
function enemyNumbers(statRules,xpRules,e){
 const boss=e.mode==='boss';
 // Potwory kwatery mają poziom walczącej postaci, więc nie mają stałych liczb.
 if(!boss&&e.mapId==='kwatera')return {};
 try{
  const stats=enemyStats(statRules,e.mode,e.level,boss?e.stats:e.combat,e.mapId);
  const gold=boss?e.gold:(e.combat?.gold??stats.gold)*(xpRules.goldPct??50)/100;
  const exp=boss?e.exp:Number(mobRewardXp(validateMobXpRules(xpRules),e.level,e.level,e.variant??1,noXpBonuses,()=>0));
  return Object.fromEntries(Object.entries({hp:stats.hp,attack:stats.attack,defense:stats.defense,exp,gold}).filter(([,v])=>Number.isFinite(v)).map(([k,v])=>[k,Math.floor(v)]));
 }catch{return {};}
}
// Indeks liczymy raz na opublikowaną rewizję: publikacja zmienia id, więc zmiany z kreatora widać od razu.
function knowledgeIndex(pool,revisionId){
 return catalogContent(revisionId,'knowledge',async()=>{
  const {rows}=await pool.query("SELECT kind,definition_id AS id,data FROM content_definitions WHERE revision_id=$1 AND kind IN ('item','enemy','loot_table','quest','recipe','plan_rules','combat_rules','race','technique','pickup') ORDER BY kind,definition_id",[revisionId]);
  const statRules=await loadEnemyStatRules(pool,revisionId).catch(error=>{
   // Brak zasad to stan treści; chwilowy błąd bazy nie może zostać w pamięci indeksu do następnej publikacji.
   if(error.message!=='Missing mob rules')throw error;
   return null;
  });
  const xpRules=rows.find(r=>r.kind==='combat_rules'&&r.id==='mob_xp')?.data??{};
  return buildKnowledge(rows,{enemyInfo:e=>statRules?enemyNumbers(statRules,xpRules,e):{}});
 });
}
/** @param {any} auth @param {any} pool @param {{loadMaps?:()=>Promise<any[]>}} [options] */
export function knowledgeHandler(auth,pool,{loadMaps=async()=>[]}={}){
 return async(req,path)=>{
  if(path!=='/api/v1/knowledge')return null;
  if(req.method!=='GET')return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:'GET'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  if(!token||!await auth.authenticate(token))return reply(401,{error:'unauthorized'});
  const p=new URL(req.url,'http://localhost').searchParams;
  const kind=p.get('kind')??'item',id=p.get('id'),query=(p.get('q')??'').trim().toLocaleLowerCase('pl');
  const number=(name,fallback)=>{const v=p.get(name);return !v?fallback:/^[1-9][0-9]{0,6}$/.test(v)?Number(v):NaN;};
  const page=number('page',1),from=number('from',1),to=number('to',9999999);
  const dept=p.get('dept')??'',mode=p.get('mode')??'',race=p.get('race')??'';
  if(!Object.hasOwn(sections,kind)||query.length>100||Number.isNaN(page+from+to)||page>9999||id&&id.length>192||dept&&!(kind==='bonus'?Object.hasOwn(bonusDepartments,dept):departments.includes(dept))||mode&&!enemyModes.includes(mode)||race.length>64)return reply(400,{error:'invalid_request'});
  const revisionId=await publishedRevisionId(pool);
  if(!revisionId)return reply(503,{error:'knowledge_unavailable'});
  const index=await knowledgeIndex(pool,revisionId);
  const text=index.texts[sections[kind]]??'';
  // Nazwy lokacji należą do opublikowanego świata, nie do rewizji treści, więc dokładamy je przy odpowiedzi.
  const places=async()=>{
   const names=new Map((await loadMaps()).map(m=>[m.id,m.name]));
   return e=>({...e,maps:e.maps.length?e.maps.map(m=>names.get(m)??m):['Wszystkie otwarte lokacje']});
  };
  if(id){
   const entry=kind==='item'?index.items.get(index.aliases.get(id)??id):kind==='enemy'?index.enemies.get(id):kind==='bonus'?index.bonuses.get(id):null;
   if(!entry)return reply(404,{error:'not_found'});
   if(kind==='item')return reply(200,{entry:{...entry,upgrades:index.upgrade(entry.id)}});
   return reply(200,{entry:kind==='enemy'?(await places())(entry):entry});
  }
  if(kind==='common')return reply(200,{text,layers:index.layers});
  if(kind==='bonus'){
   // Jeden dział naraz; wpisanie nazwy szuka we wszystkich.
   const all=[...index.bonuses.values()],depts=Object.entries(bonusDepartments).filter(([d])=>all.some(x=>x.dept===d)).map(([d,label])=>({id:d,label}));
   const picked=depts.some(d=>d.id===dept)?dept:depts[0]?.id??'';
   const entries=all.filter(x=>query?x.name.toLocaleLowerCase('pl').includes(query):x.dept===picked).map(({rows,text:_,...x})=>x);
   return reply(200,{text,dept:picked,depts,entries,page:1,hasNext:false,total:entries.length});
  }
  const all=kind==='item'?[...index.items.values()]:kind==='enemy'?[...index.enemies.values()]:index[kind];
  let found=all.filter(x=>x.name.toLocaleLowerCase('pl').includes(query)
   &&(kind!=='item'||(!race||fitsItemRace(x,race))&&x.requiredLevel>=from&&x.requiredLevel<=to)
   &&(kind!=='enemy'||(x.level??1)>=from&&(x.level??1)<=to));
  let facets={};
  if(kind==='item'&&dept)({entries:found,facets}=department(found,dept,p.get('set'),p.get('slot')));
  if(kind==='enemy'){
   facets={modes:enemyModes.filter(m=>all.some(x=>x.mode===m))};
   if(mode)found=found.filter(x=>x.mode===mode);
  }
  let entries=found.slice((page-1)*size,page*size);
  if(kind==='item')entries=entries.map(({sources,contents,stats,description,...x})=>x);
  if(kind==='enemy')entries=entries.map(({drops,layers,...e})=>e).map(await places());
  return reply(200,{page,hasNext:found.length>page*size,total:found.length,text,...facets,entries});
 };
}
