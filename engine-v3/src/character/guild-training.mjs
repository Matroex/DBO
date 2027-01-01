// Zakładka Trening: kto z gildii trenuje, i wsparcie kolegi (każdy raz na dany trening).
import {actor,guildHqEffects} from './guild-planets.mjs';
import {changeWallet} from '../economy/wallet.mjs';

export const supportAllCost=1n;
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
// Trwające treningi członków gildii (skończone, czekające na odbiór, nie przyjmują już wsparcia).
const active=`FROM training_jobs j JOIN guild_members m ON m.character_id=j.character_id JOIN characters h ON h.id=j.character_id
 WHERE m.guild_id=$1 AND h.deleted_at IS NULL AND j.kind='attribute' AND j.status='active' AND j.ends_at>clock_timestamp()`;

export async function guildTrainingView(pool,accountId,id){
 const me=await actor(pool,accountId,id);
 if(!me.guild_id)return {guild:null};
 const {rows}=await pool.query(`SELECT j.id,h.id AS character_id,h.name,j.parameters,j.ends_at,clock_timestamp() AS now,
  COALESCE((SELECT sum(s.pct) FROM training_supports s WHERE s.job_id=j.id),0)::float AS pct,
  COALESCE((SELECT json_agg(json_build_object('id',s.supporter_id,'name',s.supporter_name) ORDER BY s.created_at) FROM training_supports s WHERE s.job_id=j.id),'[]') AS supporters
  ${active} ORDER BY j.ends_at,h.name`,[me.guild_id]);
 const effects=await guildHqEffects(pool,me.guild_id);
 const trainings=rows.map(r=>({jobId:r.id,characterId:r.character_id,name:r.name,attribute:r.parameters.attribute,reward:r.parameters.reward,
  bonus:Math.floor(r.parameters.reward*r.pct/100),endsAt:r.ends_at,supporters:r.supporters.map(s=>s.name),
  canSupport:r.character_id!==me.id&&!r.supporters.some(s=>s.id===me.id)}));
 // [L41] Koniec treningu zamiast pozostałych sekund: odpowiedź nie zmienia się co sekundę. Czas serwera kalibruje licznik w kliencie.
 return {serverTime:rows[0]?.now,guild:{tag:me.tag??null},supportPct:effects.supportPct,supportAllCost:Number(supportAllCost),trainings};
}

export async function changeGuildTraining(pool,accountId,id,input){
 const action=input?.action;
 if(!['support','support_all'].includes(action))throw Error('invalid_request');
 if(action==='support'&&(typeof input.jobId!=='string'||!uuid.test(input.jobId)))throw Error('invalid_request');
 if(action==='support_all'&&(typeof input.operationId!=='string'||!uuid.test(input.operationId)))throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const me=await actor(c,accountId,id,true);
  if(!me.guild_id)throw Error('guild_forbidden');
  const {supportPct}=await guildHqEffects(c,me.guild_id);
  // Blokada treningu: odbiór wyniku i wsparcie nie mijają się w pół drogi.
  const {rows}=await c.query(`SELECT j.id ${active} AND j.character_id<>$2 AND NOT EXISTS(SELECT 1 FROM training_supports s WHERE s.job_id=j.id AND s.supporter_id=$2)
   ${action==='support'?'AND j.id=$3':''} ORDER BY j.id FOR UPDATE OF j`,action==='support'?[me.guild_id,me.id,input.jobId]:[me.guild_id,me.id]);
  if(!rows.length)throw Error('training_nothing_to_support');
  if(action==='support_all'){
   const paid=await changeWallet(c,{characterId:me.id,currencyId:'dragon_coin',delta:-supportAllCost,operationId:input.operationId,reason:'training_support_all'});
   if(paid.replayed)throw Error('operation_conflict');
  }
  for(const row of rows)await c.query('INSERT INTO training_supports(job_id,supporter_id,supporter_name,pct) VALUES($1,$2,$3,$4)',[row.id,me.id,me.name,supportPct]);
  await c.query('COMMIT');return {ok:true,supported:rows.length};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
