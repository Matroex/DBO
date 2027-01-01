import {attackPlanet} from './guild-conquest.mjs';
import {guildTeleportView,changeGuildTeleport} from './guild-planets.mjs';
import {guildHqView,changeGuildHq} from './guild-hq.mjs';
import {guildTrainingView,changeGuildTraining} from './guild-training.mjs';
import {loadGuildRules,guildCapacity} from '../content/guild-rules.mjs';
import {sendGuildGroupMail} from './guild-group.mjs';
import {guildActivity} from './guild-activity.mjs';
import {guildEconomy,changeGuildEconomy} from './guild-economy.mjs';
import {changeGuildMember} from './guild-members.mjs';
import {guildInvites,changeGuildInvite} from './guild-invites.mjs';
import {updateGuildText} from './guild-notes.mjs';
import {createGuild} from './guild-create.mjs';
import {guildBonuses} from './guild-bonuses.mjs';
const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/guild(?:\/(members|planet|notes|invites|economy|activity|group|presence|teleport|hq|training))?$/i;
// Fragi: wygrane ataki i wygrane obrony na mapie od północy czasu polskiego. Dwa liczenia zamiast OR, żeby każde szło własnym indeksem.
export function fragsTodaySql(member,now='now()'){
 const count=(side,outcome)=>`(SELECT count(*) FROM pvp_map_fights f WHERE f.${side}=${member} AND f.outcome='${outcome}' AND f.created_at>=date_trunc('day',${now} AT TIME ZONE 'Europe/Warsaw') AT TIME ZONE 'Europe/Warsaw')`;
 return '('+count('attacker_id','win')+'+'+count('defender_id','loss')+')::int';
}
export function guildHandler(auth,pool){
 return async(req,path)=>{
  const match=pattern.exec(path);if(!match)return null;
  const [,rawId,rawResource]=match,id=rawId.toLowerCase(),resource=rawResource?.toLowerCase();
  const writable=!resource||['notes','invites','members','economy','group','presence','teleport','hq','training'].includes(resource);
  if(req.method!=='GET'&&(!writable||req.method!=='POST'))return {status:405,headers:{Allow:writable?'GET, POST':'GET'},body:{error:'method_not_allowed'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return {status:401,body:{error:'unauthorized'}};
  // Sygnał „gracz jest w grze” dla kropki statusu na liście członków. Nie przedłuża sesji.
  if(resource==='presence'){
   if(req.method!=='POST')return {status:405,headers:{Allow:'POST'},body:{error:'method_not_allowed'}};
   const {rowCount}=await pool.query('UPDATE characters SET last_seen_at=now() WHERE id=$1 AND account_id=$2',[id,account.id]);
   return rowCount?{status:200,body:{ok:true}}:{status:404,body:{error:'not_found'}};
  }
  if(req.method==='POST'){
   let input;
   try{
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
    const chunks=[];let size=0;
    for await(const chunk of req){size+=chunk.length;if(size>16000)throw Error();chunks.push(chunk);}
    input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!(resource==='group'?['subject','body','operationId']:resource==='notes'?['field','text']:resource==='invites'?['action','targetId']:resource==='teleport'?['action','on','planetId','characterIds']:resource==='training'?['action','jobId','operationId']:resource==='hq'?['action','expectedLevel','upgrade']:resource==='members'?['action','targetId','permissions']:resource==='economy'?['action','amount','operationId','planet','building','expectedLevel','expectedCost']:['name','tag','currency','expectedCost']).includes(k)))throw Error();
    if(resource==='group'&&typeof input.operationId!=='string')throw Error();
    if((!resource||resource==='economy'&&['buy_planet','upgrade_building'].includes(input.action))&&(!Number.isSafeInteger(input.expectedCost)||input.expectedCost<0))throw Error();
   }catch{return {status:400,body:{error:'invalid_request'}};}
   try{if(resource==='group')return {status:200,body:await sendGuildGroupMail(pool,account.id,id,input)};
    if(resource==='economy')return {status:200,body:await changeGuildEconomy(pool,account.id,id,input)};
    if(resource==='members')return {status:200,body:await changeGuildMember(pool,account.id,id,input)};
    if(resource==='invites')return {status:200,body:await changeGuildInvite(pool,account.id,id,input)};
    if(resource==='teleport')return {status:200,body:input.action==='attack'?await attackPlanet(pool,account.id,id,input.planetId):await changeGuildTeleport(pool,account.id,id,input)};
    if(resource==='training')return {status:200,body:await changeGuildTraining(pool,account.id,id,input)};
    if(resource==='hq')return {status:200,body:await changeGuildHq(pool,account.id,id,input)};
    if(resource==='notes')return {status:200,body:await updateGuildText(pool,account.id,id,input)};
    return {status:201,body:{guild:await createGuild(pool,account.id,id,input)}};}
   catch(e){
    if(e.message==='invalid_request')return {status:400,body:{error:e.message}};
    if(e.message==='attack_cooldown')return {status:429,body:{error:e.message,retryAfterSeconds:e.retryAfter}};
    if(e.message==='guild_forbidden')return {status:403,body:{error:e.message}};
    if(e.message==='not_found')return {status:404,body:{error:e.message}};
    if(['already_member','guild_name_taken','guild_tag_taken','Insufficient funds','invite_exists','invite_missing','request_exists','request_missing','guild_full','guild_transfer_required','insufficient_funds','insufficient_exp','operation_conflict','wallet_overflow','guild_planet_owned','guild_planet_required','guild_level_conflict','guild_members_changed','guild_price_conflict','guild_building_max','teleport_limit','teleport_not_ready','planet_unknown','planet_owned','planet_limit','no_warriors','hq_busy','hq_guild_level','hq_points','hq_locked','hq_used_today','hq_voyages','training_nothing_to_support'].includes(e.message))return {status:409,body:{error:e.message==='Insufficient funds'?'insufficient_funds':e.message}};
    throw e;
   }
  }
  if(resource==='group')return {status:405,headers:{Allow:'POST'},body:{error:'method_not_allowed'}};
  if(resource==='activity'){
   try{return {status:200,body:await guildActivity(pool,account.id,id)};}catch(e){if(e.message==='not_found')return {status:404,body:{error:'not_found'}};throw e;}
  }
  if(resource==='teleport'){
   try{return {status:200,body:await guildTeleportView(pool,account.id,id)};}catch(e){if(e.message==='not_found')return {status:404,body:{error:'not_found'}};throw e;}
  }
  if(resource==='training'){
   try{return {status:200,body:await guildTrainingView(pool,account.id,id)};}catch(e){if(e.message==='not_found')return {status:404,body:{error:'not_found'}};throw e;}
  }
  if(resource==='hq'){
   try{return {status:200,body:await guildHqView(pool,account.id,id)};}catch(e){if(e.message==='not_found')return {status:404,body:{error:'not_found'}};throw e;}
  }
  if(resource==='economy'){
   try{return {status:200,body:await guildEconomy(pool,account.id,id)};}catch(e){if(e.message==='not_found')return {status:404,body:{error:'not_found'}};throw e;}
  }
  if(resource==='invites'){
   try{return {status:200,body:await guildInvites(pool,account.id,id)};}catch(e){if(e.message==='not_found')return {status:404,body:{error:'not_found'}};throw e;}
  }
  // Bilans wojen pokazuje tylko karta główna; notatki, planeta i członkowie go nie liczą.
  const wars=resource?'':',(SELECT count(*)::int FROM guild_wars w WHERE w.status=\'finished\' AND w.winner=g.id AND g.id IN (w.guild_a,w.guild_b)) AS wars_won,(SELECT count(*)::int FROM guild_wars w WHERE w.status=\'finished\' AND w.winner IS NOT NULL AND w.winner<>g.id AND g.id IN (w.guild_a,w.guild_b)) AS wars_lost';
  const {rows:[row]}=await pool.query('SELECT c.id,m.guild_id,g.name AS guild_name,g.tag,g.leader_id,g.notes,g.message,g.public_description,m.permissions,g.level,g.buildings,g.guild_level,g.guild_exp::text AS guild_exp,(SELECT sha256 FROM guild_images i WHERE i.guild_id=g.id AND i.kind=\'logo\') AS img_logo,(SELECT sha256 FROM guild_images i WHERE i.guild_id=g.id AND i.kind=\'background\') AS img_background,(SELECT sha256 FROM guild_images i WHERE i.guild_id=g.id AND i.kind=\'art\') AS img_art'+wars+',(SELECT count(*)::text FROM guild_members gm WHERE gm.guild_id=m.guild_id) AS member_count FROM characters c LEFT JOIN guild_members m ON m.character_id=c.id LEFT JOIN guilds g ON g.id=m.guild_id WHERE c.id=$1 AND c.account_id=$2',[id,account.id]);
  if(!row)return {status:404,body:{error:'not_found'}};
  if(resource==='notes')return {status:200,body:{notes:row.guild_id?row.notes:null,message:row.guild_id?row.message:null,description:row.guild_id?row.public_description:null,editable:!!row.guild_id&&(row.leader_id===id||row.permissions?.includes('notes')===true)}};
  if(resource==='planet'){
   if(!row.guild_id)return {status:200,body:{planet:null}};
   const buildings=Object.fromEntries(['hq','pantry','spirit','arena','training','education','smith','beds','wars','command','capsule'].map(key=>[key,Math.max(0,Math.min(key==='wars'?5:50,Math.trunc(Number(row.buildings?.[key])||0)))]));
   return {status:200,body:{planet:{buildings}}};
  }
  if(resource){
   if(!row.guild_id)return {status:200,body:{members:[]}};
   const {rows:members}=await pool.query('SELECT c.id,c.name,c.level,c.race_id,m.permissions,(SELECT COALESCE(sum(d.amount),0)::text FROM guild_deposit_ledger d WHERE d.guild_id=m.guild_id AND d.character_id=c.id AND d.currency=\'zeni\') AS contributed_zeni,(SELECT COALESCE(sum(d.amount),0)::text FROM guild_deposit_ledger d WHERE d.guild_id=m.guild_id AND d.character_id=c.id AND d.currency=\'exp\') AS contributed_exp,(SELECT sha256 FROM character_avatars v WHERE v.character_id=c.id) AS avatar,'+fragsTodaySql('c.id')+' AS frags_today,CASE WHEN (SELECT banned_at FROM accounts a WHERE a.id=c.account_id) IS NOT NULL THEN \'ban\' WHEN c.last_seen_at>now()-interval \'90 seconds\' THEN \'online\' WHEN c.last_seen_at<now()-interval \'7 days\' THEN \'away\' ELSE \'offline\' END AS status FROM guild_members m JOIN characters c ON c.id=m.character_id WHERE m.guild_id=$1 AND EXISTS (SELECT 1 FROM guild_members own JOIN characters owner ON owner.id=own.character_id WHERE own.guild_id=m.guild_id AND owner.id=$2 AND owner.account_id=$3) ORDER BY c.level DESC,c.experience DESC,lower(c.name),c.id',[row.guild_id,id,account.id]);
   return {status:200,body:{members}};
  }
  const rules=await loadGuildRules(pool);
  return {status:200,body:{creationCosts:rules.creation,guild:row.guild_id?{id:row.guild_id,name:row.guild_name,tag:row.tag??null,leaderId:row.leader_id??null,canRecruit:row.leader_id===row.id||row.permissions?.includes('recruit')===true,permissions:row.permissions??[],level:row.level,memberCount:row.member_count,images:{logo:row.img_logo??null,background:row.img_background??null,art:row.img_art??null},
   // Poziom gildii (EXP z wojen) i poziom planety (EXP z depozytu) to dwie osobne wartości; „poziom ulepszeń” to suma poziomów wszystkich budynków.
   stats:{guildLevel:row.guild_level,guildExp:row.guild_exp,planetLevel:row.level,warsWon:row.wars_won,warsLost:row.wars_lost,upgradeLevels:Object.entries(row.buildings??{}).reduce((sum,[key,value])=>sum+Math.max(0,Math.min(key==='wars'?5:50,Math.trunc(Number(value))||0)),0)},capacity:guildCapacity(row.buildings,rules),bonuses:guildBonuses(row.level,row.buildings,rules)}:null}};
 };
}
