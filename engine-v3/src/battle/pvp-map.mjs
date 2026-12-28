// Pojedynek PvP z mapy świata: atakujący i obrońca stoją na tym samym polu (obrońca może być offline, może to być też inna postać tego samego konta).
// Cooldown ataku na tego samego gracza: 1 godzina; 5 minut przy remisie i podczas wojny ich gildii.
// Podczas wojny wygrany pojedynek daje punkt gildii zwycięzcy i 20% szans na Zenkai Boost (poziom × mnożnik z kreatora do losowej statystyki). Walka, która kończy się już po wojnie, nie daje punktu ani Zenkai Boost.
import {loadPlayerSnapshot} from './player-snapshot.mjs';
import {randomInt} from 'node:crypto';
import {resolveRecordedDuel} from './duel-service.mjs';
import {assertFreeToFight} from './world-repository.mjs';
import {settleSpiritJob} from '../character/spirit-session.mjs';
import {addMedalProgress} from '../character/medals.mjs';
import {recordHunterProgress} from '../character/hunter-progress.mjs';
import {settleEndedWars} from '../character/guild-wars.mjs';
import {deliverMail} from '../character/mail.mjs';
import {battleParticipants,battleAction} from './battle-report.mjs';
import {PRESENCE_TTL_SECONDS} from './world-presence.mjs';
import {loadGuildBonuses} from '../character/guild-bonuses.mjs';
import {rolledBonuses} from './player-snapshot.mjs';
import {loadCompetitiveRules} from '../content/competitive-rules.mjs';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/pvp$/i;
export const pvpRules=Object.freeze({cooldownMinutes:60,shortCooldownMinutes:5,zenkaiChancePct:20,tileSize:32});
export const zenkaiStats=Object.freeze(['strength','speed','endurance','intelligence','ki']);
const statNames={strength:'Siła',speed:'Szybkość',endurance:'Wytrzymałość',intelligence:'Inteligencja',ki:'KI'};
export async function fightOnMap(pool,accountId,characterId,{opponentId,operationId,instant=false}={},random=()=>randomInt(0,1000000)/10000){
 if(![characterId,opponentId,operationId].every(x=>typeof x==='string'&&uuid.test(x))||characterId.toLowerCase()===opponentId.toLowerCase()||typeof instant!=='boolean')throw Error('invalid_request');
 characterId=characterId.toLowerCase();opponentId=opponentId.toLowerCase();
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('SELECT pg_advisory_xact_lock_shared(21472040)');
  if(!(await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2',[characterId,accountId])).rowCount)throw Error('not_found');
  const locked=await c.query('SELECT id,account_id,instant_fights FROM characters WHERE id=ANY($1::uuid[]) AND deleted_at IS NULL ORDER BY id FOR UPDATE',[[characterId,opponentId]]);
  if(locked.rowCount!==2)throw Error('not_found');
  // Walka błyskawiczna (bez okna) wymaga wykupionego bonusu.
  if(instant&&!locked.rows.find(row=>row.id===characterId)?.instant_fights)throw Error('pvp_instant_unavailable');
  const {rows:[previous]}=await c.query('SELECT battle_id,defender_id,war_id,zenkai,outcome FROM pvp_map_fights WHERE attacker_id=$1 AND operation_id=$2',[characterId,operationId]);
  if(previous){
   if(previous.defender_id!==opponentId)throw Error('operation_conflict');
   const {rows:[battle]}=await c.query('SELECT result FROM battle_records WHERE id=$1',[previous.battle_id]);
   await c.query('COMMIT');return {battleId:previous.battle_id,...battle.result,zenkai:previous.outcome==='win'?previous.zenkai:null,replayed:true};
  }
  // Blokada tylko atakującego: trenującego albo walczącego obrońcę nadal można zaatakować.
  await assertFreeToFight(c,characterId);
  await settleEndedWars(c);
  const {rows:people}=await c.query(`SELECT h.id,h.name,h.level,l.map_id,floor(l.position_x/$3::int)::int AS tx,floor(l.position_y/$3::int)::int AS ty,m.guild_id,
   COALESCE(p.seen_at>clock_timestamp()-($2::int*interval '1 second'),false) AS online
   FROM characters h JOIN character_world_location l ON l.character_id=h.id LEFT JOIN character_world_presence p ON p.character_id=h.id LEFT JOIN guild_members m ON m.character_id=h.id
   WHERE h.id=ANY($1::uuid[])`,[[characterId,opponentId],PRESENCE_TTL_SECONDS,pvpRules.tileSize]);
  const me=people.find(x=>x.id===characterId);let them=people.find(x=>x.id===opponentId);
  // Kto siedzi w kwaterze, stoi też na polu, z którego wyruszył, i można go tam zaatakować.
  if(me&&them&&them.map_id==='kwatera'&&me.map_id!=='kwatera'){
   const {rows:[shadow]}=await c.query('SELECT origin_map_id AS map_id,floor(origin_x/$2::int)::int AS tx,floor(origin_y/$2::int)::int AS ty FROM kwatera_presence WHERE character_id=$1',[opponentId,pvpRules.tileSize]);
   if(shadow)them={...them,...shadow};
  }
  // Obrońca może być offline: jego postać stoi tam, gdzie ją zostawiono.
  if(!me||!them||me.map_id!==them.map_id||me.tx!==them.tx||me.ty!==them.ty||me.map_id==='kwatera'&&me.guild_id!==them.guild_id)throw Error('pvp_not_here');
  // Wojna między gildiami walczących skraca cooldown i liczy punkty.
  let war=null;
  if(me.guild_id&&them.guild_id&&me.guild_id!==them.guild_id){
   ({rows:[war=null]}=await c.query("SELECT id,guild_a,guild_b FROM guild_wars WHERE status='active' AND ends_at>clock_timestamp() AND LEAST(guild_a,guild_b)=LEAST($1::uuid,$2::uuid) AND GREATEST(guild_a,guild_b)=GREATEST($1::uuid,$2::uuid)",[me.guild_id,them.guild_id]));
  }
  const {rows:[last]}=await c.query('SELECT outcome,extract(epoch FROM clock_timestamp()-created_at)::float AS age FROM pvp_map_fights WHERE attacker_id=$1 AND defender_id=$2 ORDER BY created_at DESC LIMIT 1',[characterId,opponentId]);
  const waitSeconds=((last?.outcome==='draw'||war)?pvpRules.shortCooldownMinutes:pvpRules.cooldownMinutes)*60;
  if(last&&last.age<waitSeconds){const error=Error('pvp_cooldown');error.retryAfter=Math.ceil(waitSeconds-last.age);throw error;}
  const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
  if(!revision)throw Error('missing_content');
  for(const row of locked.rows)await settleSpiritJob(c,row.id);
  const battle=await resolveRecordedDuel(c,{characterId,revisionId:revision.id,mode:'pvp',enemyCharacterId:opponentId,reportLabel:'Pojedynek PvP',skipReport:true,frag:!!war});
  const outcome=battle.outcome;
  if(outcome==='win')for(let win=0;win<(battle.doubleWin?2:1);win++){await recordHunterProgress(c,{characterId,type:'pvp'});await addMedalProgress(c,characterId,'pvp_wins');}
  let zenkai=null,score=null;
  if(war&&outcome!=='draw'){
   const winner=outcome==='win'?me:them,wins=battle.doubleWin?2:1,boosts=[];
   // [43a] Pula włączonej formy zwycięzcy: szansa (punkty procentowe) i siła Zenkai Boost.
   const form=(await loadPlayerSnapshot(c,winner.id,revision.id)).formPool??{};
   const perLevel=(await loadCompetitiveRules(c,revision.id)).pvp.zenkaiBoostPerLevel;
   for(let i=0;i<wins;i++)if(random()<pvpRules.zenkaiChancePct+(form.zenkaiBoostChancePct??0)){
    const stat=zenkaiStats[randomInt(0,zenkaiStats.length)],gearPct=(await Promise.all(['main','pvp'].map(set=>rolledBonuses(c,winner.id,revision.id,set,['zenkaiBoostPct'])))).reduce((sum,b)=>sum+(b.zenkaiBoostPct??0),0),amount=Math.floor(winner.level*perLevel*(1+((await loadGuildBonuses(c,winner.id)).hq.zenkaiPct+gearPct+(form.zenkaiBoostPct??0))/100));
    boosts.push({stat,amount});
   }
   // Wiersz wojny blokuje dopiero ten zapis (do COMMIT), więc walki jednej wojny liczą się równolegle. Wojna, która skończyła się w trakcie walki, nie dostaje punktu;
   // warunek na ends_at pomija ją bez czekania na rozliczenie, które trzyma wiersz i wysyła pocztę do walczących (inaczej zakleszczenie).
   ({rows:[score]}=await c.query("UPDATE guild_wars SET score_a=score_a+$2,score_b=score_b+$3 WHERE id=$1 AND status='active' AND ends_at>clock_timestamp() RETURNING score_a,score_b",[war.id,winner.guild_id===war.guild_a?wins:0,winner.guild_id===war.guild_b?wins:0]));
   if(!score)war=null;
   else for(const {stat,amount} of boosts){
    await c.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,$3) ON CONFLICT(character_id,stat_id) DO UPDATE SET value=character_stats.value+$3',[winner.id,stat,amount]);
    if(zenkai)zenkai.second={stat,amount};else zenkai={characterId:winner.id,stat,amount};
   }
  }
  // Remis nie zmienia punktów, ale komunikat o wojnie ma pokazać aktualny wynik. INSERT z war_id i tak blokuje wiersz wojny (klucz obcy), więc ten sam
  // warunek musi tu pominąć skończoną wojnę bez czekania na rozliczenie (inaczej zakleszczenie); trwającej rozliczenie nie ruszy do COMMIT (SKIP LOCKED).
  if(war&&!score){
   ({rows:[score]}=await c.query("SELECT score_a,score_b FROM guild_wars WHERE id=$1 AND status='active' AND ends_at>clock_timestamp() FOR KEY SHARE",[war.id]));
   if(!score)war=null;
  }
  await c.query('INSERT INTO pvp_map_fights(operation_id,battle_id,attacker_id,defender_id,outcome,war_id,zenkai) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)',[operationId,battle.battleId,characterId,opponentId,outcome,war?.id??null,zenkai?JSON.stringify(zenkai):null]);
  // Raporty (klik odtwarza walkę): obrońca dostaje je zawsze, bo nic nie klikał; atakujący tylko po przegranej.
  const participants=await battleParticipants(c,{characterId,enemyCharacterId:opponentId});
  const defenderResult={win:'loss',loss:'win',draw:'draw'}[outcome],words={win:'wygrana',loss:'porażka',draw:'remis'};
  const boost=zenkai&&zenkai.characterId===opponentId?'\nZenkai Boost: +'+zenkai.amount+' '+statNames[zenkai.stat]+'.'+(zenkai.second?' Drugi Zenkai Boost: +'+zenkai.second.amount+' '+statNames[zenkai.second.stat]+'.':''):'';
  await deliverMail(c,{recipientId:opponentId,senderLabel:'Raport',kind:'report',subject:('Pojedynek PvP: '+words[defenderResult]+' z '+me.name).slice(0,200),body:'Kliknij raport, aby zobaczyć przebieg walki.'+boost,action:battleAction(battle.battleId,participants,{role:'defense',result:defenderResult})});
  if(outcome==='win'&&zenkai?.second)await deliverMail(c,{recipientId:characterId,senderLabel:'Raport',kind:'report',subject:'Podwójna wygrana PvP',body:'Drugi Zenkai Boost: +'+zenkai.second.amount+' '+statNames[zenkai.second.stat]+'.',action:battleAction(battle.battleId,participants,{role:null,result:outcome})});
  if(outcome==='loss')await deliverMail(c,{recipientId:characterId,senderLabel:'Raport',kind:'report',subject:('Pojedynek PvP: porażka z '+them.name).slice(0,200),body:'Kliknij raport, aby zobaczyć przebieg walki.',action:battleAction(battle.battleId,participants,{role:'attack',result:'loss'})});
  await c.query('COMMIT');
  const mineIsA=war?.guild_a===me.guild_id;
  return {...battle,zenkai:zenkai&&zenkai.characterId===characterId?zenkai:null,war:war?{id:war.id,mine:mineIsA?score?.score_a:score?.score_b,theirs:mineIsA?score?.score_b:score?.score_a}:null,cooldownSeconds:((outcome==='draw'||war)?pvpRules.shortCooldownMinutes:pvpRules.cooldownMinutes)*60};
 }catch(error){await c.query('ROLLBACK');throw error;}finally{c.release();}
}
export function pvpMapHandler(auth,pool){
 return async(req,path)=>{
  const match=pattern.exec(path);if(!match)return null;
  if(req.method!=='POST')return {status:405,headers:{Allow:'POST'},body:{error:'method_not_allowed'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return {status:401,body:{error:'unauthorized'}};
  let input;
  try{
   if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
   const chunks=[];let size=0;
   for await(const chunk of req){size+=chunk.length;if(size>1024)throw Error();chunks.push(chunk);}
   input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
   if(!input||typeof input!=='object'||Array.isArray(input))throw Error();
  }catch{return {status:400,body:{error:'invalid_request'}};}
  try{return {status:200,body:await fightOnMap(pool,account.id,match[1],input)};}
  catch(error){
   if(error.message==='pvp_cooldown')return {status:429,body:{error:error.message,retryAfterSeconds:error.retryAfter}};
   const status={invalid_request:400,not_found:404,pvp_not_here:409,pvp_same_account:409,operation_conflict:409,activity_busy:409,world_battle_busy:409,pvp_instant_unavailable:403}[error.message];
   if(!status)throw error;
   return {status,body:{error:error.message}};
  }
 };
}
