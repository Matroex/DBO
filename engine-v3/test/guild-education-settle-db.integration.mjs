// Ulepszenie Centrum edukacji rozlicza tylko medytujących: członek bez sesji ducha nie dokłada zapytań pod blokadą składu.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import pg from 'pg';
import {resetMedalCache} from '../src/character/medals.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {changeGuildEconomy} from '../src/character/guild-economy.mjs';

test('education upgrade settles meditating members and costs no query per idle member',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 let queries=0;
 const counting={connect:async()=>{const client=await pool.connect();return {query:(...args)=>{queries++;return client.query(...args);},release:()=>client.release()};}};
 try{
  const q=(text,values)=>pool.query(text,values);
  const revision=(await q("SELECT id FROM content_revisions WHERE status='published'")).rows[0].id;
  let guilds=0;
  const upgrade=async(idle,meditating)=>{
   const suffix=randomUUID().slice(0,8),owner=(await q('INSERT INTO accounts(login,password_hash) VALUES($1,$2) RETURNING id',['ge_'+randomUUID(),'test'])).rows[0].id;
   const leader=await new CharacterService(pool).create(owner,{name:'Ed '+suffix,raceId:'saiyan'});
   const guild=(await q("INSERT INTO guilds(name,tag,leader_id,planet_key,zeni_balance,buildings) VALUES($1,$2,$3,'ziemia',1000000000000,'{\"education\":5}') RETURNING id",['E'+suffix,'E'+(++guilds),leader.id])).rows[0].id;
   const ids=[leader.id];
   for(let i=1;i<idle+meditating;i++){
    const member=(await q('INSERT INTO accounts(login,password_hash) VALUES($1,$2) RETURNING id',['ge_'+randomUUID(),'test'])).rows[0].id;
    ids.push((await q("INSERT INTO characters(account_id,name,race_id,slot,level) VALUES($1,$2,'saiyan',0,50) RETURNING id",[member,'Ed '+randomUUID().slice(0,8)])).rows[0].id);
   }
   // Medytują ostatni na liście (bez lidera, jeśli są inni), połowa sesji już się skończyła.
   const busy=ids.slice(ids.length-meditating);
   for(const member of ids)await q('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[guild,member]);
   for(const [i,member] of busy.entries())await q("INSERT INTO training_jobs(character_id,revision_id,kind,starts_at,ends_at,status,parameters) VALUES($1,$2,'spirit',now()-make_interval(mins=>$3),now()+make_interval(mins=>60-$3),'active','{\"processed\":0}')",[member,revision,i%2?90:30]);
   resetMedalCache();
   const random=Math.random;Math.random=()=>0;
   queries=0;const started=performance.now();
   try{assert.deepEqual(await changeGuildEconomy(counting,owner,leader.id,{action:'upgrade_building',building:'education',expectedLevel:5}),{ok:true});}finally{Math.random=random;}
   const result={queries,ms:Math.round(performance.now()-started)};
   const {rows}=await q("SELECT j.character_id,j.status,(j.parameters->>'processed')::int AS processed,p.level,p.points::text,p.bonuses,(SELECT count(*)::int FROM character_spirit_advancements a WHERE a.character_id=j.character_id) AS advances,(SELECT value::text FROM medal_counters m WHERE m.character_id=j.character_id AND metric='train_hours') AS medal_minutes FROM training_jobs j LEFT JOIN character_spirit_progress p ON p.character_id=j.character_id WHERE j.character_id=ANY($1::uuid[])",[ids]);
   const byMember=busy.map(member=>{const {character_id:_,...state}=rows.find(r=>r.character_id===member);return state;});
   assert.deepEqual(byMember.map(s=>[s.status,s.processed,s.medal_minutes,s.advances>0]),busy.map((_,i)=>i%2?['completed',60,'60',true]:['active',30,'30',true]),'every meditating member is settled');
   const {rows:[after]}=await q("SELECT buildings->>'education' AS education FROM guilds WHERE id=$1",[guild]);
   assert.equal(after.education,'6');
   result.state=createHash('sha256').update(JSON.stringify(byMember)).digest('hex').slice(0,12);
   return result;
  };
  if(process.env.GUILD_MEASURE)for(const [i,m] of [[1,0],[150,0],[140,10],[100,50],[0,150]]){
   await upgrade(1,1);const runs=[];
   for(let n=0;n<5;n++)runs.push(await upgrade(i,m));
   console.log('MEASURE members='+(i+m)+' meditating='+m+' queries='+runs[0].queries+' ms='+runs.map(r=>r.ms).join('/')+' state='+[...new Set(runs.map(r=>r.state))].join(','));
  }
  // Pierwsze ulepszenie rozgrzewa pamięć treści.
  await upgrade(1,1);
  const small=await upgrade(1,2),idle=await upgrade(21,2);
  assert.equal(idle.queries,small.queries,'twenty more idle members cost no query');
 }finally{await pool.end();}
});
