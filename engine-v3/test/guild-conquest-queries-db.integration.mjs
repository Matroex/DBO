// Atak na planetę czyta oba składy zbiorczo: wojownik bez sesji ducha nie dokłada zapytań, a medytujący dokłada tylko swoje zapisy.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {resetMedalCache} from '../src/character/medals.mjs';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {attackPlanet} from '../src/character/guild-conquest.mjs';
import {planetMapId} from '../src/character/guild-planets.mjs';

test('planet attack: queries do not grow with idle warriors on either side and only by the settlement writes with meditating ones',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 let queries=0;
 const counting={connect:async()=>{const client=await pool.connect();return {query:(...args)=>{queries++;return client.query(...args);},release:()=>client.release()};}};
 try{
  const q=(text,values)=>pool.query(text,values);
  const revision=(await q("SELECT id FROM content_revisions WHERE status='published'")).rows[0].id;
  const auth=new AuthService(pool),chars=new CharacterService(pool);
  // Gildia z liderem i wojownikami na planecie; idle bez sesji ducha, meditating z sesją po 30 minutach.
  // Tag ma unikalny indeks, a 4 losowe znaki hex potrafią się powtórzyć; plik ma własną bazę, więc licznik wystarcza.
  let guilds=0;
  const squad=async(idle,meditating)=>{
   const suffix=randomUUID().slice(0,8),account=await auth.register('cq_'+suffix,'test-password');
   const leader=await chars.create(account.id,{name:'Lider '+suffix,raceId:'saiyan'});
   const guild=(await q('INSERT INTO guilds(name,tag,leader_id) VALUES($1,$2,$3) RETURNING id',['C'+suffix,'C'+(++guilds),leader.id])).rows[0].id;
   await q("INSERT INTO guild_hq_upgrades(guild_id,key,level) VALUES($1,'voyages',1)",[guild]);
   const ids=[leader.id];
   for(let i=1;i<idle+meditating;i++){
    const owner=(await q('INSERT INTO accounts(login,password_hash) VALUES($1,$2) RETURNING id',['cq_'+randomUUID(),'test'])).rows[0].id;
    ids.push((await q("INSERT INTO characters(account_id,name,race_id,slot,level) VALUES($1,$2,'saiyan',0,50) RETURNING id",[owner,'Wojownik '+randomUUID().slice(0,8)])).rows[0].id);
   }
   for(const [i,id] of ids.entries()){
    await q('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[guild,id]);
    if(i<meditating)await q("INSERT INTO training_jobs(character_id,revision_id,kind,starts_at,ends_at,status,parameters) VALUES($1,$2,'spirit',now()-interval '30 minutes',now()+interval '30 minutes','active','{\"processed\":0}')",[id,revision]);
   }
   return {account,leader:leader.id,guild,ids};
  };
  const place=async(s,planet)=>{for(const id of s.ids)await q("INSERT INTO planet_presence(character_id,planet_id,guild_id,origin_map_id,origin_x,origin_y) VALUES($1,$2,$3,'laguna',100,120)",[id,planet,s.guild]);};
  const attack=async(idle,meditating)=>{
   const attackers=await squad(idle,meditating),defenders=await squad(idle,meditating);
   await q('DELETE FROM planet_presence');await q('DELETE FROM planet_control');
   await place(attackers,'ziemia');await place(defenders,'ziemia');
   await q("UPDATE character_world_location SET map_id=$2,position_x=128,position_y=128 WHERE character_id=$1",[attackers.leader,planetMapId('ziemia')]);
   await q("INSERT INTO planet_control(planet_id,guild_id) VALUES('ziemia',$1)",[defenders.guild]);
   // Definicje medali żyją w pamięci 15 s: bez tego jedna walka pytałaby o nie bazę, a druga nie (zależnie od obciążenia).
   resetMedalCache();
   queries=0;const started=performance.now(),random=Math.random;
   // Bez losowych awansów ducha, których zapisy zależą od szczęścia.
   Math.random=()=>0.999999;
   let outcome;
   try{outcome=await attackPlanet(counting,attackers.account.id,attackers.leader,'ziemia',()=>0.5);}finally{Math.random=random;}
   const result={queries,ms:Math.round(performance.now()-started)};
   assert.deepEqual([outcome.attackers,outcome.defenders],[idle+meditating,idle+meditating]);
   const {rows:[spirit]}=await q("SELECT count(*)::int AS n FROM training_jobs WHERE character_id=ANY($1::uuid[]) AND (parameters->>'processed')::int>=30",[[...attackers.ids,...defenders.ids]]);
   assert.equal(spirit.n,2*meditating,'every meditating warrior of both guilds is settled');
   return result;
  };
  if(process.env.CONQUEST_MEASURE)for(const [i,m] of [[1,0],[50,0],[40,10],[25,25],[0,50]]){await attack(1,1);console.log('MEASURE '+(i+m)+'v'+(i+m)+' meditating per side='+m+' '+JSON.stringify(await attack(i,m)));}
  // Pierwsza walka rozgrzewa pamięć treści.
  await attack(1,1);
  const small=await attack(1,2),idle=await attack(11,2),meditating=await attack(1,12);
  assert.equal(idle.queries,small.queries,'ten more idle warriors per side cost no query');
  const perMeditating=(meditating.queries-small.queries)/20;
  assert.ok(perMeditating<=8,'queries per extra meditating warrior: '+perMeditating);
 }finally{await pool.end();}
});
