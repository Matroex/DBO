// Player-facing, read-only projection of the current published catalog.
import {catalogContent,publishedRevisionId} from './content-cache.mjs';
import {buildKnowledge} from './knowledge-index.mjs';
import {loadEnemyStatRules,enemyStats} from '../battle/enemy-stats.mjs';
import {mobRewardXp,validateMobXpRules} from '../../dist/domain/mob-rewards.js';
import {fitsItemRace,itemCategoryLabels} from '../client/item-categories.mjs';

const reply=(status,body)=>({status,body});
const size=30;
const sections={item:'items',enemy:'enemies',common:'common',race:'races',technique:'techniques'};
const categoryLabels={...itemCategoryLabels,particle:'Cząsteczki',other:'Inne'};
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
  const {rows}=await pool.query("SELECT kind,definition_id AS id,data FROM content_definitions WHERE revision_id=$1 AND kind IN ('item','enemy','loot_table','quest','recipe','combat_rules','race','technique') ORDER BY kind,definition_id",[revisionId]);
  const statRules=await loadEnemyStatRules(pool,revisionId).catch(()=>null);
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
  const category=p.get('category')??'',race=p.get('race')??'';
  if(!Object.hasOwn(sections,kind)||query.length>100||Number.isNaN(page+from+to)||page>9999||id&&id.length>192||category.length>20||race.length>64)return reply(400,{error:'invalid_request'});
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
   const entry=kind==='item'?index.items.get(id):kind==='enemy'?index.enemies.get(id):null;
   if(!entry)return reply(404,{error:'not_found'});
   return reply(200,{entry:kind==='enemy'?(await places())(entry):entry});
  }
  if(kind==='common')return reply(200,{text,layers:index.layers});
  const all=kind==='item'?[...index.items.values()]:kind==='enemy'?[...index.enemies.values()]:index[kind];
  const found=all.filter(x=>x.name.toLocaleLowerCase('pl').includes(query)
   &&(kind!=='item'||(!category||x.category===category)&&(!race||fitsItemRace(x,race))&&x.requiredLevel>=from&&x.requiredLevel<=to)
   &&(kind!=='enemy'||(x.level??1)>=from&&(x.level??1)<=to));
  let entries=found.slice((page-1)*size,page*size);
  if(kind==='item')entries=entries.map(({sources,contents,stats,description,...x})=>x);
  if(kind==='enemy')entries=entries.map(({drops,layers,...e})=>e).map(await places());
  const categories=kind==='item'?Object.entries(categoryLabels).filter(([key])=>all.some(x=>x.category===key)).map(([id,label])=>({id,label})):undefined;
  return reply(200,{page,hasNext:found.length>page*size,total:found.length,text,...(categories?{categories}:{}),entries});
 };
}
