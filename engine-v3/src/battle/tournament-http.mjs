import {loadCompetitiveRules} from '../content/competitive-rules.mjs';
import {tournamentClock,tournamentCategory,tournamentCategories,tournamentCapacity,tournamentFee,tournamentGoldReward} from './tournament-rules.mjs';
import {enrollTournament} from './tournament-enrollment.mjs';
// Avatary i nagroda nie są częścią zapisanego wyniku, więc działa to też dla starszych turniejów.
async function resultExtras(c,{id,category,result,revision_id},rules){
 const ids=result.start.filter(p=>!p.npc).map(p=>p.id);
 const {rows:avatars}=await c.query('SELECT character_id,sha256 FROM character_avatars WHERE character_id=ANY($1::uuid[])',[ids]);
 const {chest,premium}=rules.categories[category];
 const {rows:[item]}=await c.query("SELECT data->>'name' AS name FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id=$2",[revision_id,chest]);
 // Smocze monety mogą być podwojone serią logowań — pokazujemy to, co zwycięzca faktycznie dostał.
 const {rows:[paid]}=await c.query("SELECT delta::text FROM wallet_ledger WHERE operation_id=$1 AND currency_id='dragon_coin' AND reason='tournament_win'",[id]);
 return {avatars:Object.fromEntries(avatars.map(a=>[a.character_id,a.sha256])),reward:result.winner.npc?null:{gold:String(rules.goldReward),premium:paid?.delta??String(premium),chest:item?.name??chest}};
}
// Drabinka z historii: tylko dla postaci, która grała w tym turnieju.
export async function tournamentResultView(pool,accountId,id,tournamentId){
 const c=await pool.connect();
 try{
  await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  const {rows:[t]}=await c.query('SELECT t.id,t.day::text,t.category,t.result,t.revision_id FROM tournaments t JOIN tournament_entrants e ON e.tournament_id=t.id JOIN characters ch ON ch.id=e.character_id WHERE t.id=$1 AND ch.id=$2 AND ch.account_id=$3 AND t.finished_at IS NOT NULL',[tournamentId,id,accountId]);
  if(!t)throw Error('not_found');
  const extras=await resultExtras(c,t,(await loadCompetitiveRules(c,t.revision_id)).tournament);
  await c.query('COMMIT');return {id:t.id,day:t.day,category:t.category,result:t.result,...extras};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
// Zapas w COALESCE: wiersze rozliczone przez starą wersję serwera już po migracji nie mają kolumny winner.
// PostgreSQL sięga po result dopiero wtedy.
const winnerColumn="COALESCE(t.winner,t.result->'winner') AS winner";
// Drabinka dnia bez logów walk: PostgreSQL wycina je u siebie, więc serwer ich nawet nie parsuje.
const bracketJson="jsonb_build_object('start',result->'start','winner',result->'winner','rounds',(SELECT jsonb_agg((SELECT jsonb_agg(m-'start'-'log' ORDER BY j) FROM jsonb_array_elements(r) WITH ORDINALITY x(m,j)) ORDER BY i) FROM jsonb_array_elements(result->'rounds') WITH ORDINALITY y(r,i)))";
async function ownCharacter(db,accountId,id){
 const {rows:[self]}=await db.query('SELECT id,level FROM characters WHERE id=$1 AND account_id=$2',[id,accountId]);
 if(!self)throw Error('not_found');
 return self;
}
// Rozstrzygnięty wynik się nie zmienia, więc te dwa odczyty nie potrzebują wspólnej transakcji.
export async function tournamentBracketView(pool,accountId,id,category,{clock:tournamentTime=tournamentClock}={}){
 tournamentCategory(category);
 await ownCharacter(pool,accountId,id);
 const {day}=await tournamentTime(pool);
 const {rows:[t]}=await pool.query(`SELECT id,category,revision_id,${bracketJson} AS result FROM tournaments WHERE day=$1 AND category=$2 AND finished_at IS NOT NULL`,[day,category]);
 if(!t)return {category,id:null,result:null};
 const extras=await resultExtras(pool,t,(await loadCompetitiveRules(pool,t.revision_id)).tournament);
 return {category,id:t.id,day,result:t.result,...extras};
}
// Jedna walka z logiem. Wczorajsza też, bo strona otwarta przed północą pokazuje jeszcze tamtą drabinkę.
export async function tournamentMatchView(pool,accountId,id,tournamentId,round,index,{clock:tournamentTime=tournamentClock}={}){
 await ownCharacter(pool,accountId,id);
 const {day}=await tournamentTime(pool);
 const {rows:[row]}=await pool.query("SELECT result->'rounds'->$3::int->$4::int AS match FROM tournaments WHERE id=$1 AND day>=$2::date-1 AND finished_at IS NOT NULL",[tournamentId,day,round,index]);
 if(!row?.match)throw Error('not_found');
 return {match:row.match};
}
export async function tournamentView(pool,accountId,id,{clock:tournamentTime=tournamentClock}={}){
 const c=await pool.connect();
 try{
  await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  const self=await ownCharacter(c,accountId,id);
  const clock=await tournamentTime(c);
  const {rows}=await c.query(`SELECT id,category,${winnerColumn},finished_at,revision_id FROM tournaments t WHERE day=$1 ORDER BY category`,[clock.day]);
  const {rows:entrantsToday}=await c.query('SELECT t.category,e.character_id,e.name,e.level FROM tournament_entrants e JOIN tournaments t ON t.id=e.tournament_id WHERE t.day=$1 ORDER BY t.category,e.enrolled_at,e.character_id',[clock.day]);
  const enrollment=entrantsToday.find(r=>r.character_id===self.id)?.category??null;
  const {rows:[published]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
  if(!published)throw Error('missing_content');
  const {tournament:current}=await loadCompetitiveRules(c,published.id);
  // Kategorie zwykle mają tę samą rewizję: w obrębie żądania każdą czytamy raz.
  const rulesByRevision=new Map([[published.id,current]]),categories=[];
  for(const [category,rules] of Object.entries(tournamentCategories)){
   const t=rows.find(r=>r.category===category);
   const entrants=entrantsToday.filter(r=>r.category===category).map(r=>({id:r.character_id,name:r.name,level:r.level}));
   const revisionId=t?.revision_id??published.id;
   let config=rulesByRevision.get(revisionId);
   if(!config)rulesByRevision.set(revisionId,config=(await loadCompetitiveRules(c,revisionId)).tournament);
   categories.push({category,...rules,...config.categories[category],revisionId,fee:String(config.fee),goldReward:String(config.goldReward),id:t?.id??null,entrants,finished:Boolean(t?.finished_at),winner:t?.winner??null,finishedAt:t?.finished_at??null,canEnroll:clock.phase==='open'&&!enrollment&&!t?.finished_at&&self.level>=rules.min&&self.level<=rules.max&&entrants.length<tournamentCapacity});
  }
  const {rows:history}=await c.query(`SELECT t.day::text,t.category,t.id,${winnerColumn},t.finished_at FROM tournaments t JOIN tournament_entrants e ON e.tournament_id=t.id WHERE e.character_id=$1 AND t.finished_at IS NOT NULL ORDER BY t.day DESC LIMIT 30`,[id]);
  const {rows:[wallet]}=await c.query("SELECT balance::text FROM wallets WHERE character_id=$1 AND currency_id='gold'",[id]);
  await c.query('COMMIT');return {...clock,level:self.level,enrollment,categories,history,gold:wallet?.balance??'0',fee:String(current.fee),goldReward:String(current.goldReward),capacity:tournamentCapacity};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/tournament(?:\/(enroll)|\/results\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}))?$/i;
export function tournamentHandler(auth,pool){
 return async(req,path)=>{
  const match=pattern.exec(path);if(!match)return null;
  const [,id,action,tournamentId]=match,method=action?'POST':'GET';
  if(req.method!==method)return {status:405,headers:{Allow:method},body:{error:'method_not_allowed'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return {status:401,body:{error:'unauthorized'}};
  try{
   if(tournamentId)return {status:200,body:await tournamentResultView(pool,account.id,id,tournamentId)};
   if(!action){
    const query=new URL(req.url??'/','http://localhost').searchParams;
    if(query.has('tournament')){
     const [matchTournament,round,index]=['tournament','round','match'].map(key=>query.get(key)??'');
     if(!uuid.test(matchTournament)||!/^\d{1,2}$/.test(round)||!/^\d{1,2}$/.test(index))throw Error('invalid_request');
     return {status:200,body:await tournamentMatchView(pool,account.id,id,matchTournament,Number(round),Number(index))};
    }
    const category=query.get('category');
    return {status:200,body:category===null?await tournamentView(pool,account.id,id):await tournamentBracketView(pool,account.id,id,category)};
   }
   let input;
   try{
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
    const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>4096)throw Error();chunks.push(chunk);}
    input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==2||typeof input.category!=='string'||typeof input.expectedRevisionId!=='string'||!uuid.test(input.expectedRevisionId))throw Error();
   }catch{return {status:400,body:{error:'invalid_request'}};}
   return {status:200,body:await enrollTournament(pool,account.id,id,input.category,{expectedRevisionId:input.expectedRevisionId})};
  }catch(e){
   const codes={invalid_request:400,not_found:404,tournament_already_enrolled:409,tournament_registration_closed:409,tournament_level:409,tournament_full:409,tournament_revision_conflict:409,'Insufficient funds':409,missing_content:503};
   if(Object.hasOwn(codes,e.message))return {status:codes[e.message],body:{error:e.message==='Insufficient funds'?'insufficient_funds':e.message}};
   throw e;
  }
 };
}
