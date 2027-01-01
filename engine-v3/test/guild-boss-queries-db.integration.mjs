// Boss gildyjny czyta skład zbiorczo: członek bez sesji ducha nie dokłada zapytań, a medytujący dokłada tylko swoje zapisy.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {resetMedalCache} from '../src/character/medals.mjs';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {changeGuildHq} from '../src/character/guild-hq.mjs';

test('guild boss: queries do not grow with idle members and only by the settlement writes with meditating ones',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 let queries=0;
 const counting={connect:async()=>{const client=await pool.connect();return {query:(...args)=>{queries++;return client.query(...args);},release:()=>client.release()};}};
 try{
  const q=(text,values)=>pool.query(text,values);
  const revision=(await q("SELECT id FROM content_revisions WHERE status='published'")).rows[0].id;
  const auth=new AuthService(pool),chars=new CharacterService(pool);
  // Tag ma unikalny indeks, a 4 losowe znaki hex potrafią się powtórzyć; plik ma własną bazę, więc licznik wystarcza.
  let guilds=0;
  const attack=async(idle,meditating)=>{
   const suffix=randomUUID().slice(0,8),account=await auth.register('bq_'+suffix,'test-password');
   const leader=await chars.create(account.id,{name:'Lider '+suffix,raceId:'saiyan'});
   const guild=(await q('INSERT INTO guilds(name,tag,leader_id) VALUES($1,$2,$3) RETURNING id',['B'+suffix,'B'+(++guilds),leader.id])).rows[0].id;
   await q('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[guild,leader.id]);
   await q("INSERT INTO guild_hq_upgrades(guild_id,key,level) VALUES($1,'challenge',1)",[guild]);
   for(let i=0;i<idle+meditating;i++){
    const owner=(await q('INSERT INTO accounts(login,password_hash) VALUES($1,$2) RETURNING id',['bq_'+randomUUID(),'test'])).rows[0].id;
    const id=(await q("INSERT INTO characters(account_id,name,race_id,slot,level) VALUES($1,$2,'saiyan',0,50) RETURNING id",[owner,'Czlonek '+randomUUID().slice(0,8)])).rows[0].id;
    await q('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[guild,id]);
    if(i<meditating)await q("INSERT INTO training_jobs(character_id,revision_id,kind,starts_at,ends_at,status,parameters) VALUES($1,$2,'spirit',now()-interval '30 minutes',now()+interval '30 minutes','active','{\"processed\":0}')",[id,revision]);
   }
   // Definicje medali żyją w pamięci 15 s: bez tego jedna walka pytałaby o nie bazę, a druga nie (zależnie od obciążenia).
   resetMedalCache();
   queries=0;const started=performance.now(),random=Math.random;
   // Bez losowych awansów ducha, których zapisy zależą od szczęścia.
   Math.random=()=>0.999999;
   try{await changeGuildHq(counting,account.id,leader.id,{action:'boss'});}finally{Math.random=random;}
   const result={queries,ms:Math.round(performance.now()-started)};
   const {rows:[spirit]}=await q("SELECT count(*)::int AS n FROM training_jobs j JOIN guild_members m ON m.character_id=j.character_id WHERE m.guild_id=$1 AND (j.parameters->>'processed')::int>=30",[guild]);
   assert.equal(spirit.n,meditating,'every meditating member is settled');
   return result;
  };
  // Pierwsza walka rozgrzewa pamięć treści.
  await attack(1,1);
  const small=await attack(2,2),idle=await attack(12,2),meditating=await attack(2,12);
  if(process.env.BOSS_MEASURE)for(const [i,m] of [[149,0],[99,50],[0,149]])console.log('MEASURE members='+(i+m+1)+' meditating='+m+' '+JSON.stringify(await attack(i,m)));
  assert.equal(idle.queries,small.queries,'ten more idle members cost no query');
  const perMeditating=(meditating.queries-small.queries)/10;
  assert.ok(perMeditating<=8,'queries per extra meditating member: '+perMeditating);
 }finally{await pool.end();}
});
