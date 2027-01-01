import {guildBuildingKeys,guildBuildingLevel} from '../content/guild-rules.mjs';
import {friendsOf} from './friends.mjs';
import {raceAllowed} from '../client/technique-levels.mjs';
import {activeTitle} from './titles.mjs';
import {characterMedals} from './medals.mjs';
import {itemTooltipView,loadItemViewRules,itemDefinitionView} from '../inventory/item-view.mjs';
import {publishedRevisionId,revisionItems} from '../content/content-cache.mjs';
const metrics={exp:'c.experience',level:'c.level',bosses:"COALESCE(b.wins,0)",pvpWins:"COALESCE(b.wins,0)",spirit:"COALESCE(s.level,1)",battlePoints:"COALESCE(bp.value,0)",fame:"COALESCE(fm.value,500)",tournaments:"COALESCE(tw.value,0)",dragonBalls:"COALESCE(db.value,0)",medals:"COALESCE(md.value,0)",achievements:"COALESCE(ac.value,0)"};
function rankingInput({category='exp',query='',page=1}={}){
 if(!Object.hasOwn(metrics,category)||typeof query!=='string'||query.length>64||!Number.isSafeInteger(page)||page<1||page>1000000)throw Error('invalid_request');
 return {category,query,page};
}
export async function characterRanking(pool,input){
 const {category,query,page}=rankingInput(input);
 const metric=metrics[category];
 // Doświadczenie to punkty w bieżącym poziomie (po awansie liczą się od nowa), więc najpierw decyduje poziom.
 const order=category==='exp'?'c.level DESC,c.experience DESC':metric+' DESC,c.level DESC';
 const c=await pool.connect();
 try{
  await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  const {rows:[counts]}=await c.query("SELECT count(*)::text AS total,count(*) FILTER (WHERE strpos(lower(name),lower($1))>0 OR $1='')::text AS filtered FROM characters WHERE deleted_at IS NULL",[query]);
  // Only aggregate battle history for categories that actually require it.
  const battleMode=category==='bosses'?'boss':category==='pvpWins'?'pvp':null;
  const battleJoin=battleMode?" LEFT JOIN (SELECT character_id,COALESCE(sum(CASE WHEN result->>'doubleWin'='true' THEN 2 ELSE 1 END),0) AS wins FROM battle_records WHERE mode='"+battleMode+"' AND outcome='win' GROUP BY character_id) b ON b.character_id=c.id":"";
  const counters={battlePoints:'bp',fame:'fm',tournaments:'tw',dragonBalls:'db',medals:'md',achievements:'ac'};
  const alias=Object.hasOwn(counters,category)?counters[category]:null;
  const counterJoin=alias?" LEFT JOIN character_dashboard_metrics "+alias+" ON "+alias+".character_id=c.id AND "+alias+".metric='"+category+"'":"";
  const spiritJoin=category==='spirit'?" LEFT JOIN character_spirit_progress s ON s.character_id=c.id":"";
  // Logo i teksty powstają dopiero dla zwracanej strony. Logo liczone dla całej tabeli zawyżało też szacowany koszt i włączało JIT.
  const {rows}=await c.query(`WITH ranked AS (SELECT c.id,c.name,c.level,c.race_id,g.id AS guild_id,g.name AS guild_name,g.tag AS guild_tag,${metric} AS value,row_number() OVER (ORDER BY ${order},lower(c.name),c.id) AS rank FROM characters c${battleJoin}${counterJoin}${spiritJoin} LEFT JOIN guild_members m ON m.character_id=c.id LEFT JOIN guilds g ON g.id=m.guild_id WHERE c.deleted_at IS NULL) SELECT id,name,level,race_id,guild_id,guild_name,guild_tag,(SELECT sha256 FROM guild_images i WHERE i.guild_id=p.guild_id AND i.kind='logo') AS guild_logo,value::text AS value,rank::text AS rank FROM (SELECT * FROM ranked WHERE $1='' OR strpos(lower(name),lower($1))>0 ORDER BY ranked.rank LIMIT 20 OFFSET $2) p ORDER BY p.rank`,[query,(page-1)*20]);
  await c.query('COMMIT');return {category,page,pageSize:20,...counts,rows};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
export async function publicCharacterProfile(pool,id,{loadMaps}={}){
 if(typeof id!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))throw Error('invalid_request');
 // Profil czyta poza transakcją, więc id rewizji ustalamy raz dla wszystkich odczytów treści.
 const revisionId=await publishedRevisionId(pool);
 const {rows:[profile]}=await pool.query("SELECT c.id,c.name,c.race_id,c.level,c.experience::text,g.id AS guild_id,(SELECT sha256 FROM character_avatars v WHERE v.character_id=c.id) AS avatar,(SELECT d.data->>'name' FROM content_definitions d WHERE d.revision_id=$2 AND d.kind='race' AND d.definition_id=c.race_id) AS race_name,(SELECT map_id FROM character_world_location w WHERE w.character_id=c.id) AS map_id,g.name AS guild_name,g.tag AS guild_tag,(SELECT sha256 FROM guild_images i WHERE i.guild_id=g.id AND i.kind='logo') AS guild_logo,COALESCE(s.level,1) AS spirit_level,(SELECT count(*)::text FROM battle_records b WHERE b.character_id=c.id AND b.mode='boss' AND b.outcome='win') AS boss_wins,(SELECT COALESCE(sum(CASE WHEN result->>'doubleWin'='true' THEN 2 ELSE 1 END),0)::text FROM battle_records b WHERE b.character_id=c.id AND b.mode='pvp' AND b.outcome='win') AS pvp_wins FROM characters c LEFT JOIN guild_members m ON m.character_id=c.id LEFT JOIN guilds g ON g.id=m.guild_id LEFT JOIN character_spirit_progress s ON s.character_id=c.id WHERE c.id=$1 AND c.deleted_at IS NULL",[id,revisionId]);
 if(!profile)throw Error('not_found');
 // Podgląd profilu jak w main (renderCharacterProfile w trybie tylko do odczytu): atrybuty i założony zestaw główny.
 const {rows:stats}=await pool.query("SELECT stat_id,value FROM character_stats WHERE character_id=$1 AND stat_id IN ('strength','speed','endurance','intelligence','ki','divineKi')",[id]);
 profile.attributes=Object.fromEntries(stats.filter(r=>r.stat_id!=='divineKi'||Number(r.value)).map(r=>[r.stat_id,Number(r.value)]));
 const {rows:equipped}=await pool.query("SELECT definition_id,quality_id,upgrade_level,quantity,attributes,equipment_slot FROM inventory_items WHERE character_id=$1 AND (equipment_slot LIKE 'main:%' OR equipment_slot LIKE 'pvp:%')",[id]);
 const definitions=equipped.length?await revisionItems(pool,revisionId):new Map();
 const worn=equipped.flatMap(row=>definitions.has(row.definition_id)?[{...row,data:definitions.get(row.definition_id)}]:[]);
 const rules=worn.length?await loadItemViewRules(pool,revisionId):{};
 const {map_id:mapId,...shown}=profile;
 const maps=mapId&&loadMaps?await loadMaps():[];
 shown.location=maps.find(m=>m.id===mapId)?.name??null;
 // shortcut: „najsilniejsze” = największe bazowe obrażenia, potem poziom; ulepszenia technik nie są liczone.
 const {rows:known}=await pool.query("SELECT t.technique_id AS id,t.level,t.from_book,d.data,a.kind AS ascension FROM character_techniques t LEFT JOIN character_ascensions a ON a.character_id=t.character_id AND a.technique_id=t.technique_id JOIN content_definitions d ON d.revision_id=$2 AND d.kind='technique' AND d.definition_id=t.technique_id WHERE t.character_id=$1 ORDER BY COALESCE((d.data->>'baseDamage')::numeric,0) DESC,t.level DESC,t.technique_id",[id,revisionId]);
 shown.techniques=known.filter(t=>t.from_book||raceAllowed(t.data,profile.race_id)).slice(0,5).map(t=>({id:t.id,level:t.level,name:t.data.name+(t.ascension==='divine'?' (Boska)':''),formId:t.data.formId,...(t.ascension==='divine'?{divine:true}:{})}));
 shown.friends=await friendsOf(pool,id);
 const title=await activeTitle(pool,id);
 shown.title=title?.name??null;shown.titleColor=title?.color??null;
 shown.medals=await characterMedals(pool,id);
 // Wiersz „Odrodzenia” tylko przy włączonym systemie.
 const {rows:[reborn]=[]}=await pool.query("SELECT COALESCE((SELECT count FROM character_rebirth WHERE character_id=$1),0) AS count FROM content_definitions WHERE revision_id=$2 AND kind='combat_rules' AND definition_id='rebirth' AND data->>'enabled'='true'",[id,revisionId]);
 if(reborn)shown.rebirths=reborn.count;
 shown.equipment=worn.map(({data,...row})=>{const view=itemTooltipView(rules,row,data,worn.filter(w=>w.equipment_slot.startsWith('pvp:')).map(w=>w.definition_id));return {...row,definition:itemDefinitionView(data,{},row),...(view?{view}:{})};});
 return {profile:shown};
}
// Profil gildii widzi każdy gracz: tylko publiczne pola, żadnych wpłat, notatek ani ogłoszeń.
export async function publicGuild(pool,id){
 if(typeof id!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))throw Error('invalid_request');
 const image=kind=>"(SELECT sha256 FROM guild_images i WHERE i.guild_id=g.id AND i.kind='"+kind+"')";
 const wars="(SELECT count(*)::int FROM guild_wars w WHERE w.status='finished' AND g.id IN (w.guild_a,w.guild_b) AND ";
 const {rows:[row]}=await pool.query('SELECT g.id,g.name,g.tag,g.leader_id,g.guild_level,g.level AS planet_level,g.buildings,g.public_description AS description,'+image('logo')+' AS logo,'+image('art')+' AS art,'+wars+'w.winner=g.id) AS wars_won,'+wars+'w.winner<>g.id) AS wars_lost,'+wars+'w.winner IS NULL) AS wars_draws FROM guilds g WHERE g.id=$1',[id]);
 if(!row)throw Error('not_found');
 // Miejsce: poziom gildii, przy remisie EXP zdobyte w wojnach (guild_exp zawiera też wpłaty i maleje przy awansie).
 // shortcut: sumuje wszystkie wojny przy każdym otwarciu profilu; przy tysiącach wojen trzymać sumę w guilds.
 const {rows:[{rank}]}=await pool.query('WITH score AS (SELECT g.id,g.guild_level,COALESCE(w.exp,0) AS exp FROM guilds g LEFT JOIN (SELECT winner,sum(reward_exp) AS exp FROM guild_wars WHERE winner IS NOT NULL GROUP BY winner) w ON w.winner=g.id) SELECT 1+count(o.id)::int AS rank FROM score me LEFT JOIN score o ON (o.guild_level,o.exp)>(me.guild_level,me.exp) WHERE me.id=$1',[id]);
 const {rows:members}=await pool.query('SELECT c.id,c.name,c.level,(SELECT sha256 FROM character_avatars v WHERE v.character_id=c.id) AS avatar FROM guild_members m JOIN characters c ON c.id=m.character_id WHERE m.guild_id=$1 AND c.deleted_at IS NULL ORDER BY c.level DESC,c.experience DESC,lower(c.name),c.id',[id]);
 const {buildings,...guild}=row;
 return {guild:{...guild,rank,members,buildings:Object.fromEntries(guildBuildingKeys.map(key=>[key,guildBuildingLevel(buildings,key)]))}};
}
// Każdy odczyt rankingu przechodzi całą tabelę, a odpowiedź nie zależy od pytającego. Dlatego proces trzyma jedną na
// (kategoria, szukany tekst, strona). Cudze zmiany, także nazwy i usunięcie postaci, widać najpóźniej po rankingTtlMs.
export const rankingTtlMs=30_000;
export const rankingCacheLimit=200;
function cachedRanking(pool){
 /** @type {Map<string,{startedAt:number,result:ReturnType<typeof characterRanking>}>} */
 const cache=new Map();
 return input=>{
  const {category,query,page}=rankingInput(input),key=JSON.stringify([category,query,page]);
  const held=cache.get(key);
  if(held&&performance.now()-held.startedAt<rankingTtlMs)return held.result;
  const next={startedAt:performance.now(),result:characterRanking(pool,{category,query,page})};
  // Kolejność w Map to kolejność odczytów: po przekroczeniu limitu wypada najstarszy.
  cache.delete(key);cache.set(key,next);
  if(cache.size>rankingCacheLimit)cache.delete(cache.keys().next().value);
  next.result.catch(()=>{if(cache.get(key)===next)cache.delete(key);});
  return next.result;
 };
}
export function rankingHandler(auth,pool,{loadMaps}={}){
 const ranking=cachedRanking(pool);
 return async(req,path)=>{
  const profileMatch=/^\/api\/v1\/community\/profile\/([0-9a-f-]{36})$/i.exec(path);
  const guildMatch=/^\/api\/v1\/community\/guild\/([0-9a-f-]{36})$/i.exec(path);
  if(path!=='/api/v1/community/ranking'&&!profileMatch&&!guildMatch)return null;
  const method=profileMatch||guildMatch?'GET':'POST';
  if(req.method!==method)return {status:405,headers:{Allow:method},body:{error:'method_not_allowed'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  if(!token||!await auth.authenticate(token))return {status:401,body:{error:'unauthorized'}};
  if(profileMatch||guildMatch){try{return {status:200,body:profileMatch?await publicCharacterProfile(pool,profileMatch[1],{loadMaps}):await publicGuild(pool,guildMatch[1])};}catch(e){if(e.message==='not_found')return {status:404,body:{error:e.message}};if(e.message==='invalid_request')return {status:400,body:{error:e.message}};throw e;}}
  let input;
  try{
   if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
   const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>4096)throw Error();chunks.push(chunk);}
   input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
   if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['category','query','page'].includes(k)))throw Error();
  }catch{return {status:400,body:{error:'invalid_request'}};}
  try{return {status:200,body:await ranking(input)};}catch(e){if(e.message==='invalid_request')return {status:400,body:{error:e.message}};throw e;}
 };
}
