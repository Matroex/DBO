// Wojny gildii: wypowiada się je wpisując skrót gildii, trwają godzinę, a każdy wygrany pojedynek PvP daje swojej gildii punkt.
// Wygrywa gildia z większą liczbą punktów i dostaje EXP gildii (guild_exp); przy remisie nikt nic nie dostaje.
import {loadGuildRules} from '../content/guild-rules.mjs';
import {guildBonuses} from './guild-bonuses.mjs';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const warRules=Object.freeze({durationMinutes:60,baseLimit:1,winnerGuildExp:5000n,winnerPlanetPoints:100,pointsPerWin:5});
const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/guild\/wars$/i;
const label=g=>g.name+' ['+g.tag+']';
// Wszyscy adresaci poczty wojennej naraz, po id: w tej samej kolejności blokuje postacie walka.
const lockMembers='SELECT id FROM characters WHERE id IN (SELECT character_id FROM guild_members WHERE guild_id=ANY($1::uuid[])) ORDER BY id FOR KEY SHARE';
// Jeden INSERT dla całej gildii. Klucz obcy blokuje adresatów w kolejności wstawiania, stąd ORDER BY: walka też blokuje postacie po id.
async function notifyGuild(c,guildId,subject,body){
 await c.query("INSERT INTO character_mail(recipient_id,sender_label,subject,body,kind) SELECT character_id,'Wojna',$2,$3,'report' FROM guild_members WHERE guild_id=$1 ORDER BY character_id",[guildId,subject.slice(0,200),body]);
}
// Kończy wojny, którym minął czas: wynik, nagroda dla zwycięzcy i raport do członków obu gildii. Wywołujący trzyma transakcję.
export async function settleEndedWars(c){
 const due="SELECT * FROM guild_wars WHERE status='active' AND ends_at<=clock_timestamp()";
 await c.query('SAVEPOINT settle_wars');
 let {rows:ended}=await c.query(due+' ORDER BY ends_at FOR UPDATE SKIP LOCKED');
 if(ended.length){
  // Poczta bierze przez klucz obcy blokady postaci, a walka blokuje postacie i dopiero potem pisze wiersz wojny lub gildii. Dlatego wszystkich adresatów
  // wszystkich rozliczanych wojen blokujemy naraz po id, zanim cokolwiek zapiszemy. Gdy któryś jest zajęty, oddajemy wiersze wojen i czekamy bez nich (inaczej 40P01).
  const guildIds=ended.flatMap(war=>[war.guild_a,war.guild_b]);
  try{await c.query(lockMembers+' NOWAIT',[guildIds]);}
  catch(error){
   if(error.code!=='55P03')throw error;
   const ids=ended.map(war=>war.id);
   await c.query('ROLLBACK TO SAVEPOINT settle_wars');
   await c.query(lockMembers,[guildIds]);
   ({rows:ended}=await c.query(due+' AND id=ANY($1::uuid[]) ORDER BY ends_at FOR UPDATE SKIP LOCKED',[ids]));
  }
 }
 for(const war of ended){
  const winner=war.score_a>war.score_b?war.guild_a:war.score_b>war.score_a?war.guild_b:null;
  const reward=winner?warRules.winnerGuildExp:0n;
  await c.query("UPDATE guild_wars SET status='finished',finished_at=clock_timestamp(),winner=$2,reward_exp=$3 WHERE id=$1",[war.id,winner,reward.toString()]);
  // EXP za wygraną wojnę dostaje sama gildia (guild_exp); depozyt EXP planety rośnie osobno, z wpłat członków.
  if(winner)await c.query('UPDATE guilds SET guild_exp=guild_exp+$2,planet_points=planet_points+$3 WHERE id=$1',[winner,reward.toString(),warRules.winnerPlanetPoints]);
  const {rows:guilds}=await c.query('SELECT id,name,tag FROM guilds WHERE id=ANY($1::uuid[])',[[war.guild_a,war.guild_b]]);
  const byId=new Map(guilds.map(g=>[g.id,g]));
  for(const [mine,theirs,myScore,theirScore] of [[war.guild_a,war.guild_b,war.score_a,war.score_b],[war.guild_b,war.guild_a,war.score_b,war.score_a]]){
   const me=byId.get(mine),other=byId.get(theirs);if(!me||!other)continue;
   const result=winner===null?'remis':winner===mine?'zwycięstwo':'porażka';
   const body='Wojna z gildią '+label(other)+' zakończona.\nWynik: '+result+' ('+myScore+' : '+theirScore+')'+(winner===mine?'\nNagroda: +'+reward+' EXP dla gildii i +'+warRules.winnerPlanetPoints+' punktów rozwoju planety.':'');
   await notifyGuild(c,mine,'Wojna gildii: '+result,body);
  }
 }
 return ended.length;
}
export async function settleGuildWars(pool){
 const c=await pool.connect();
 try{await c.query('BEGIN');const count=await settleEndedWars(c);await c.query('COMMIT');return count;}
 catch(error){await c.query('ROLLBACK');throw error;}finally{c.release();}
}
const mapWar=(war,guildId)=>{
 const mineIsA=war.guild_a===guildId;
 return {id:war.id,mine:{tag:mineIsA?war.atag:war.btag,logo:(mineIsA?war.alogo:war.blogo)??null},opponent:{name:mineIsA?war.bname:war.aname,tag:mineIsA?war.btag:war.atag,logo:(mineIsA?war.blogo:war.alogo)??null},
  frags:{mine:mineIsA?war.score_a:war.score_b,theirs:mineIsA?war.score_b:war.score_a},startedAt:war.started_at,endsAt:war.ends_at};
};
async function warLimit(c,guild){
 const rules=await loadGuildRules(c);
 return warRules.baseLimit+guildBonuses(guild.level,guild.buildings,rules).warLimitBonus;
}
async function ownGuild(c,characterId,accountId){
 const {rows:[row]}=await c.query('SELECT c.id,m.permissions,g.id AS guild_id,g.name,g.tag,g.level,g.buildings,g.leader_id FROM characters c LEFT JOIN guild_members m ON m.character_id=c.id LEFT JOIN guilds g ON g.id=m.guild_id WHERE c.id=$1 AND c.account_id=$2',[characterId,accountId]);
 if(!row)throw Error('not_found');
 return row;
}
export async function guildWars(pool,accountId,id){
 if(typeof id!=='string'||!uuid.test(id))throw Error('invalid_request');
 id=id.toLowerCase();
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  await settleEndedWars(c);
  const own=await ownGuild(c,id,accountId);
  if(!own.guild_id){await c.query('COMMIT');return {guild:null,active:[],stats:{won:0,lost:0,draws:0,frags:0,points:0},limit:0,canDeclare:false,durationMinutes:warRules.durationMinutes};}
  const logo=side=>"(SELECT sha256 FROM guild_images i WHERE i.guild_id=w."+side+" AND i.kind='logo')";
  const {rows:active}=await c.query("SELECT w.*,ga.name AS aname,ga.tag AS atag,gb.name AS bname,gb.tag AS btag,"+logo('guild_a')+" AS alogo,"+logo('guild_b')+" AS blogo FROM guild_wars w JOIN guilds ga ON ga.id=w.guild_a JOIN guilds gb ON gb.id=w.guild_b WHERE (w.guild_a=$1 OR w.guild_b=$1) AND w.status='active' ORDER BY w.ends_at",[own.guild_id]);
  // Statystyki wojen gildii: fragi wojenne to wszystkie wygrane pojedynki jej członków w wojnach, punkty wojenne to 5 za każdą wygraną wojnę.
  const {rows:[totals]}=await c.query("SELECT count(*) FILTER (WHERE status='finished' AND winner=$1)::int AS won,count(*) FILTER (WHERE status='finished' AND winner IS NOT NULL AND winner<>$1)::int AS lost,count(*) FILTER (WHERE status='finished' AND winner IS NULL)::int AS draws,COALESCE(sum(CASE WHEN guild_a=$1 THEN score_a ELSE score_b END),0)::int AS frags FROM guild_wars WHERE guild_a=$1 OR guild_b=$1",[own.guild_id]);
  const limit=await warLimit(c,own);
  await c.query('COMMIT');
  return {guild:{name:own.name,tag:own.tag},limit,canDeclare:own.leader_id===id||own.permissions.includes('war'),durationMinutes:warRules.durationMinutes,
   active:active.map(w=>mapWar(w,own.guild_id)),stats:{won:totals.won,lost:totals.lost,draws:totals.draws,frags:totals.frags,points:totals.won*warRules.pointsPerWin}};
 }catch(error){await c.query('ROLLBACK');throw error;}finally{c.release();}
}
export async function declareWar(pool,accountId,id,input){
 if(typeof id!=='string'||!uuid.test(id)||!input||typeof input.tag!=='string')throw Error('invalid_request');
 const tag=input.tag.trim().toUpperCase();
 if(!/^[\p{L}0-9]{1,5}$/u.test(tag))throw Error('invalid_request');
 id=id.toLowerCase();
 // Osobna transakcja: rozliczenie trzyma wiersze wojen, gildii i postaci, z którymi nie wolno czekać na członków nowego przeciwnika.
 await settleGuildWars(pool);
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const first=await ownGuild(c,id,accountId);
  if(!first.guild_id)throw Error('guild_forbidden');
  const {rows:[target]}=await c.query('SELECT id,name,tag FROM guilds WHERE lower(tag)=lower($1)',[tag]);
  if(!target)throw Error('guild_not_found');
  if(target.id===first.guild_id)throw Error('war_self');
  // Najpierw postacie, potem gildie, jak w walce i akcjach gildii (inaczej 40P01). Obie gildie blokujemy w stałej kolejności,
  // żeby równoległe wypowiedzenia nie przekroczyły limitu. Kto dołączył w międzyczasie i jest zajęty: oddajemy wszystko i czekamy od nowa.
  const guildIds=[first.guild_id,target.id];
  await c.query('SAVEPOINT declare_locks');
  for(;;){
   await c.query(lockMembers,[guildIds]);
   await c.query('SELECT id FROM guilds WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[guildIds]);
   try{await c.query(lockMembers+' NOWAIT',[guildIds]);break;}
   catch(error){
    if(error.code!=='55P03')throw error;
    await c.query('ROLLBACK TO SAVEPOINT declare_locks');
   }
  }
  const own=await ownGuild(c,id,accountId);
  if(!own.guild_id)throw Error('guild_forbidden');
  if(own.leader_id!==id&&!own.permissions.includes('war'))throw Error('guild_forbidden');
  const {rows:[exists]}=await c.query("SELECT 1 FROM guild_wars WHERE status='active' AND LEAST(guild_a,guild_b)=LEAST($1::uuid,$2::uuid) AND GREATEST(guild_a,guild_b)=GREATEST($1::uuid,$2::uuid)",[own.guild_id,target.id]);
  if(exists)throw Error('war_exists');
  const {rows:[count]}=await c.query("SELECT count(*)::int AS n FROM guild_wars WHERE status='active' AND (guild_a=$1 OR guild_b=$1)",[own.guild_id]);
  if(count.n>=await warLimit(c,own))throw Error('war_limit');
  await c.query("INSERT INTO guild_wars(guild_a,guild_b,declared_by,ends_at) VALUES($1,$2,$3,clock_timestamp()+make_interval(mins=>$4::int))",[own.guild_id,target.id,id,warRules.durationMinutes]);
  const text='Wojna trwa '+warRules.durationMinutes+' min. Wygrany pojedynek PvP z członkiem tej gildii to punkt; cooldown ataku na wroga spada do 5 min.';
  await notifyGuild(c,target.id,'Wojna: '+label(own)+' wypowiada wam wojnę','Gildia '+label(own)+' wypowiedziała wam wojnę.\n'+text);
  await notifyGuild(c,own.guild_id,'Wojna z gildią '+label(target),'Wypowiedziano wojnę gildii '+label(target)+'.\n'+text);
  await c.query('COMMIT');
 }catch(error){
  await c.query('ROLLBACK');
  if(error.code==='23505')throw Error('war_exists');
  throw error;
 }finally{c.release();}
 return guildWars(pool,accountId,id);
}
export function guildWarsHandler(auth,pool){
 return async(req,path)=>{
  const match=pattern.exec(path);if(!match)return null;
  if(req.method!=='GET'&&req.method!=='POST')return {status:405,headers:{Allow:'GET, POST'},body:{error:'method_not_allowed'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return {status:401,body:{error:'unauthorized'}};
  let input=null;
  if(req.method==='POST')try{
   if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
   const chunks=[];let size=0;
   for await(const chunk of req){size+=chunk.length;if(size>1024)throw Error();chunks.push(chunk);}
   input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  }catch{return {status:400,body:{error:'invalid_request'}};}
  try{return {status:200,body:req.method==='GET'?await guildWars(pool,account.id,match[1]):await declareWar(pool,account.id,match[1],input)};}
  catch(error){
   const status={invalid_request:400,not_found:404,guild_not_found:404,guild_forbidden:403,war_self:409,war_exists:409,war_limit:409}[error.message];
   if(!status)throw error;
   return {status,body:{error:error.message}};
  }
 };
}
