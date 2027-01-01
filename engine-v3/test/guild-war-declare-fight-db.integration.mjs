import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {declareWar} from '../src/character/guild-wars.mjs';
import {changeGuildMember} from '../src/character/guild-members.mjs';
import {changeGuildInvite} from '../src/character/guild-invites.mjs';
import {fightOnMap} from '../src/battle/pvp-map.mjs';

// 40P01: wypowiedzenie wojny trzymało wiersze gildii i brało postacie (klucz obcy poczty) gildia po gildii,
// a walka i akcje gildii blokują najpierw postacie po id, dopiero potem wiersze gildii.
test('declaring a war never deadlocks with duels and guild actions of the members',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 // Bramki puszczamy też po nieudanej asercji, inaczej pool.end() czeka bez końca na wstrzymane połączenie.
 const gates=[];
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),s=Date.now().toString(36).slice(-3).toUpperCase();
  let made=0;
  const make=async()=>{const login='gwdd'+(made++)+'_'+s,account=await auth.register(login,'test-password');const hero=await chars.create(account.id,{name:login,raceId:'saiyan'});
   await pool.query("UPDATE character_world_location SET map_id='laguna',position_x=164,position_y=228 WHERE character_id=$1",[hero.id]);return {account,hero};};
  const sorted=async count=>{const people=[];for(let i=0;i<count;i++)people.push(await make());return people.sort((x,y)=>x.hero.id.localeCompare(y.hero.id));};
  let guilds=0;
  const guild=async(leader,...members)=>{const tag='G'+(guilds++).toString(36).toUpperCase()+s;const {rows:[g]}=await pool.query('INSERT INTO guilds(name,tag,leader_id) VALUES($1,$2,$3) RETURNING id',['Gildia '+tag,tag,leader.hero.id]);
   for(const m of [leader,...members])await pool.query('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[g.id,m.hero.id]);return {id:g.id,tag};};
  const lockWait=async()=> (await pool.query("SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'")).rowCount>0;
  const timeout=(promise,ms,message)=>Promise.race([promise,new Promise((_,fail)=>setTimeout(()=>fail(Error(message)),ms).unref())]);
  const duel=(attacker,defender)=>fightOnMap(pool,attacker.account.id,attacker.hero.id,{opponentId:defender.hero.id,operationId:randomUUID()},()=>0);

  // Wstrzymuje wypowiedzenie przy pierwszym pasującym zapytaniu (przed nim albo po nim), uruchamia drugą akcję, czeka aż stanie na blokadzie
  // albo się skończy, i puszcza oba. Żadna strona nie może dostać błędu.
  const race=async({leader,target,at,after=false,before=async()=>{},other})=>{
   let resume;const gate=new Promise(done=>resume=done);gates.push(resume);let atGate,hit=false;
   const reached=new Promise(done=>atGate=done);
   const paused={connect:async()=>{const client=await pool.connect();return {release:()=>client.release(),query:async(sql,args)=>{
    const stop=!hit&&sql.startsWith(at);if(stop)hit=true;
    if(stop&&!after){atGate();await gate;}
    const result=await client.query(sql,args);
    if(stop&&after){atGate();await gate;}
    return result;
   }};}};
   const declaring=timeout(declareWar(paused,leader.account.id,leader.hero.id,{tag:target.tag}),8000,'wypowiedzenie wisi');
   declaring.catch(()=>{});
   await timeout(reached,4000,'wypowiedzenie nie doszło do: '+at);
   await before();
   let done=false;
   const running=timeout(other().finally(()=>{done=true;}),8000,'druga akcja wisi');
   running.catch(()=>{});
   await timeout((async()=>{while(!done&&!(await lockWait()))await new Promise(next=>setTimeout(next,20));})(),4000,'druga akcja ani nie czeka, ani się nie skończyła');
   resume();
   const [declared,acted]=await Promise.allSettled([declaring,running]);
   for(const outcome of [declared,acted])assert.equal(outcome.status,'fulfilled',at+': '+outcome.reason?.code+' '+outcome.reason?.message);
   assert.equal(declared.value.active.length,1);
   return acted.value;
  };
  const warMailRecipients=async people=> (await pool.query("SELECT recipient_id FROM character_mail WHERE sender_label='Wojna' AND recipient_id=ANY($1::uuid[]) ORDER BY recipient_id",[people.map(p=>p.hero.id)])).rows.map(r=>r.recipient_id);
  const ids=people=>people.map(p=>p.hero.id).sort();

  // 1. Poczta poszła już do gildii zaatakowanej; członek gildii wypowiadającej (nie wypowiadający, niższe id) atakuje członka drugiej (wyższe id).
  {
   const [low,high,leader,targetLeader]=await sorted(4);
   await guild(leader,low);const target=await guild(targetLeader,high);
   await race({leader,target,at:'INSERT INTO character_mail',after:true,other:()=>duel(low,high)});
   assert.deepEqual(await warMailRecipients([low,high,leader,targetLeader]),ids([low,high,leader,targetLeader]),'po jednym raporcie dla każdego');
  }
  // 2. Członek zaatakowanej gildii odchodzi z niej: blokuje swoją postać, potem wiersz gildii.
  {
   const [leaving,leader,targetLeader]=await sorted(3);
   await guild(leader);const target=await guild(targetLeader,leaving);
   await race({leader,target,at:'INSERT INTO character_mail',other:()=>changeGuildMember(pool,leaving.account.id,leaving.hero.id,{action:'leave'})});
  }
  // 3. Ktoś przyjmuje zaproszenie już po zablokowaniu dotychczasowych członków i zaraz walczy (niższe id niż przeciwnik).
  {
   const [newcomer,leader,targetLeader]=await sorted(3);
   await guild(leader);const target=await guild(targetLeader);
   await pool.query('INSERT INTO guild_invites(guild_id,character_id,invited_by) VALUES($1,$2,$3)',[target.id,newcomer.hero.id,targetLeader.hero.id]);
   await race({leader,target,at:'SELECT id FROM guilds WHERE id=ANY',
    before:()=>changeGuildInvite(pool,newcomer.account.id,newcomer.hero.id,{action:'accept',targetId:target.id}),
    other:()=>duel(newcomer,leader)});
   assert.deepEqual(await warMailRecipients([newcomer,leader,targetLeader]),ids([newcomer,leader,targetLeader]),'nowy członek też dostaje raport');
  }
  // 4. Wypowiedzenie samo rozlicza minioną wojnę swojej gildii, a członek nowego przeciwnika (niższe id) atakuje członka tej gildii.
  {
   const [attacker,defender,leader,targetLeader,oldEnemy]=await sorted(5);
   const own=await guild(leader,defender),old=await guild(oldEnemy);const target=await guild(targetLeader,attacker);
   await declareWar(pool,leader.account.id,leader.hero.id,{tag:old.tag});
   await pool.query("UPDATE guild_wars SET ends_at=clock_timestamp()-interval '1 second' WHERE guild_a=$1",[own.id]);
   await race({leader,target,at:'SELECT id,name,tag FROM guilds',other:()=>duel(attacker,defender)});
   assert.equal((await pool.query("SELECT 1 FROM guild_wars WHERE guild_a=$1 AND status='finished'",[own.id])).rowCount,1);
  }
  // 5. Zajęty członek (trzyma go walka): wypowiedzenie czeka na niego w kolejce, a nie ponawia się w pętli, i nie trzyma przy tym gildii.
  {
   const [busy,leader,targetLeader]=await sorted(3);
   await guild(leader,busy);const target=await guild(targetLeader);
   const holder=await pool.connect();gates.push(()=>holder.release(true));
   await holder.query('BEGIN');
   await holder.query('SELECT 1 FROM characters WHERE id=$1 FOR UPDATE',[busy.hero.id]);
   const declaring=timeout(declareWar(pool,leader.account.id,leader.hero.id,{tag:target.tag}),8000,'wypowiedzenie wisi');
   declaring.catch(()=>{});
   await timeout((async()=>{while(!(await lockWait()))await new Promise(next=>setTimeout(next,20));})(),4000,'wypowiedzenie nie czeka na zajętego członka');
   await holder.query('SELECT 1 FROM guilds WHERE id=$1 FOR UPDATE NOWAIT',[target.id]);
   await holder.query('COMMIT');
   assert.equal((await declaring).active.length,1);
  }
 }finally{for(const open of gates)open();await pool.end();}
});
