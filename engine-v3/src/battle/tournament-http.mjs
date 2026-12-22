import {loadCompetitiveRules} from '../content/competitive-rules.mjs';
import {tournamentClock,tournamentCategories,tournamentCapacity,tournamentFee,tournamentGoldReward} from './tournament-rules.mjs';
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
export async function tournamentView(pool,accountId,id,{clock:tournamentTime=tournamentClock}={}){
 const c=await pool.connect();
 try{
  await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  const {rows:[self]}=await c.query('SELECT id,level FROM characters WHERE id=$1 AND account_id=$2',[id,accountId]);
  if(!self)throw Error('not_found');
  const clock=await tournamentTime(c);
  const {rows}=await c.query('SELECT id,category,result,finished_at,revision_id FROM tournaments WHERE day=$1 ORDER BY category',[clock.day]);
  const {rows:entrantsToday}=await c.query('SELECT t.category,e.character_id,e.name,e.level FROM tournament_entrants e JOIN tournaments t ON t.id=e.tournament_id WHERE t.day=$1 ORDER BY t.category,e.enrolled_at,e.character_id',[clock.day]);
  const enrollment=entrantsToday.find(r=>r.character_id===self.id)?.category??null;
  const {rows:[published]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
  if(!published)throw Error('missing_content');
  const {tournament:current}=await loadCompetitiveRules(c,published.id);
  const categories=await Promise.all(Object.entries(tournamentCategories).map(async([category,rules])=>{
   const t=rows.find(r=>r.category===category);
   const entrants=entrantsToday.filter(r=>r.category===category).map(r=>({id:r.character_id,name:r.name,level:r.level}));
   const revisionId=t?.revision_id??published.id,config=t? (await loadCompetitiveRules(c,revisionId)).tournament:current;
   return {category,...rules,...config.categories[category],revisionId,fee:String(config.fee),goldReward:String(config.goldReward),...t?.result?await resultExtras(c,t,config):{},id:t?.id??null,entrants,result:t?.result??null,finishedAt:t?.finished_at??null,canEnroll:clock.phase==='open'&&!enrollment&&!t?.finished_at&&self.level>=rules.min&&self.level<=rules.max&&entrants.length<tournamentCapacity};
  }));
  const {rows:history}=await c.query('SELECT t.day::text,t.category,t.id,t.result->\'winner\' AS winner,t.finished_at FROM tournaments t JOIN tournament_entrants e ON e.tournament_id=t.id WHERE e.character_id=$1 AND t.finished_at IS NOT NULL ORDER BY t.day DESC LIMIT 30',[id]);
  const {rows:[wallet]}=await c.query("SELECT balance::text FROM wallets WHERE character_id=$1 AND currency_id='gold'",[id]);
  await c.query('COMMIT');return {...clock,level:self.level,enrollment,categories,history,gold:wallet?.balance??'0',fee:String(current.fee),goldReward:String(current.goldReward),capacity:tournamentCapacity};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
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
   if(!action)return {status:200,body:await tournamentView(pool,account.id,id)};
   let input;
   try{
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
    const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>4096)throw Error();chunks.push(chunk);}
    input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==2||typeof input.category!=='string'||typeof input.expectedRevisionId!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(input.expectedRevisionId))throw Error();
   }catch{return {status:400,body:{error:'invalid_request'}};}
   return {status:200,body:await enrollTournament(pool,account.id,id,input.category,{expectedRevisionId:input.expectedRevisionId})};
  }catch(e){
   const codes={invalid_request:400,not_found:404,tournament_already_enrolled:409,tournament_registration_closed:409,tournament_level:409,tournament_full:409,tournament_revision_conflict:409,'Insufficient funds':409,missing_content:503};
   if(Object.hasOwn(codes,e.message))return {status:codes[e.message],body:{error:e.message==='Insufficient funds'?'insufficient_funds':e.message}};
   throw e;
  }
 };
}
