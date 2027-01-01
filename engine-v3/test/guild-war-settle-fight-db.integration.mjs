import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {declareWar,settleGuildWars} from '../src/character/guild-wars.mjs';
import {fightOnMap} from '../src/battle/pvp-map.mjs';
import {changeGuildMember} from '../src/character/guild-members.mjs';

// 40P01: rozliczenie wojny blokuje wiersze postaci (klucz obcy poczty), a walka PvP blokuje je w drugą stronę i pisze wiersz wojny.
test('duel and expired-war settlement never deadlock and settlement happens exactly once',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 // Bramki puszczamy też po nieudanej asercji, inaczej pool.end() czeka bez końca na wstrzymane połączenie.
 const gates=[];
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),s=Date.now().toString(36).slice(-4).toUpperCase();
  const make=async login=>{const account=await auth.register(login+s,'test-password');return {account,hero:await chars.create(account.id,{name:login+' '+s,raceId:'saiyan'})};};
  const stats=(who,value)=>pool.query("INSERT INTO character_stats(character_id,stat_id,value) SELECT $1,stat,$2::bigint FROM unnest(ARRAY['strength','speed','endurance','ki']) stat ON CONFLICT(character_id,stat_id) DO UPDATE SET value=excluded.value",[who.hero.id,value]);
  const place=who=>pool.query("UPDATE character_world_location SET map_id='laguna',position_x=164,position_y=228 WHERE character_id=$1",[who.hero.id]);
  const guild=async(tag,leader,members)=>{const {rows:[g]}=await pool.query('INSERT INTO guilds(name,tag,leader_id) VALUES($1,$2,$3) RETURNING id',['Gildia '+tag,tag,leader.hero.id]);for(const m of members)await pool.query('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[g.id,m.hero.id]);return g.id;};
  const warMails=async()=> (await pool.query("SELECT recipient_id,subject FROM character_mail WHERE sender_label='Wojna' ORDER BY recipient_id")).rows;
  const lockWait=async()=> (await pool.query("SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'")).rowCount>0;
  const timeout=(promise,ms,message)=>Promise.race([promise,new Promise((_,fail)=>setTimeout(()=>fail(Error(message)),ms).unref())]);
  const settledPair=async(promiseA,promiseB)=>{
   const [a,b]=await Promise.allSettled([promiseA,promiseB]);
   for(const outcome of [a,b])assert.equal(outcome.status,'fulfilled',outcome.reason?.code+' '+outcome.reason?.message);
   return [a.value,b.value];
  };
  const people=[];for(const login of ['gwdf_a','gwdf_b','gwdf_c','gwdf_d'])people.push(await make(login));
  for(const who of people)await place(who);
  // high jest w gildii A (deklarującej), low w B: rozliczenie wysyła najpierw pocztę do A, a walka blokuje postacie rosnąco po id.
  const [low,,,high]=people.slice().sort((x,y)=>x.hero.id.localeCompare(y.hero.id));
  const others=people.filter(who=>who!==low&&who!==high);
  const ga=await guild('X'+s,high,[high,others[0]]),gb=await guild('Y'+s,low,[low,others[1]]);
  const guildRewards=async()=>Object.fromEntries((await pool.query('SELECT id,guild_exp::text AS exp,planet_points::int AS points FROM guilds WHERE id=ANY($1::uuid[])',[[ga,gb]])).rows.map(g=>[g.id,{exp:g.exp,points:g.points}]));
  const sumRewards=rows=>Object.values(rows).reduce((sum,g)=>({exp:sum.exp+BigInt(g.exp),points:sum.points+g.points}),{exp:0n,points:0});
  const declare=async()=>{await declareWar(pool,high.account.id,high.hero.id,{tag:'Y'+s});await pool.query("DELETE FROM character_mail WHERE sender_label='Wojna'");};
  const expire=()=>pool.query("UPDATE guild_wars SET ends_at=clock_timestamp()-interval '1 second',score_a=1,score_b=0 WHERE guild_a=$1 AND guild_b=$2",[ga,gb]);

  // 1. Walka trzyma obie postacie i wojna mija, zanim zapisze punkt; równolegle startuje rozliczenie.
  const rewardBefore=sumRewards(await guildRewards());
  await declare();
  await stats(high,100000);await stats(low,1);
  {
   let resume;const gate=new Promise(done=>resume=done);gates.push(resume);let hit=false,atGate;
   const reached=new Promise(done=>atGate=done);
   const paused={connect:async()=>{const client=await pool.connect();return {release:()=>client.release(),query:async(sql,args)=>{
    if(!hit&&sql.startsWith('UPDATE guild_wars SET score_a=')){hit=true;atGate();await gate;}
    return client.query(sql,args);
   }};}};
   const fight=timeout(fightOnMap(paused,high.account.id,high.hero.id,{opponentId:low.hero.id,operationId:randomUUID()},()=>0),8000,'walka 1 wisi');
   fight.catch(()=>{});
   await timeout(reached,4000,'walka 1 nie doszła do zapisu punktu');
   await expire();
   let settled=false;
   const settling=timeout(settleGuildWars(pool).finally(()=>{settled=true;}),8000,'rozliczenie 1 wisi');
   settling.catch(()=>{});
   // Poczekaj, aż rozliczenie stoi na blokadzie (stary kod) albo już skończyło (poprawiony).
   await timeout((async()=>{while(!settled&&!(await lockWait()))await new Promise(next=>setTimeout(next,20));})(),4000,'rozliczenie 1 ani nie czeka, ani się nie skończyło');
   resume();
   const [fightResult,settleCount]=await settledPair(fight,settling);
   assert.equal(settleCount,1);
   assert.equal(fightResult.outcome,'win');
   assert.equal(fightResult.war,null);
   const {rows:[war]}=await pool.query('SELECT status,score_a,score_b FROM guild_wars WHERE guild_a=$1 AND guild_b=$2',[ga,gb]);
   assert.deepEqual(war,{status:'finished',score_a:1,score_b:0});
   assert.equal((await warMails()).length,4,'raport wojenny dla każdego z 4 członków');
   const afterFirst=sumRewards(await guildRewards());
   assert.deepEqual({exp:afterFirst.exp-rewardBefore.exp,points:afterFirst.points-rewardBefore.points},{exp:5000n,points:100},'nagroda wojenna wypłacona dokładnie raz');
  }

  // 2. Rozliczenie już wysłało pocztę do pierwszej gildii; wtedy startuje nowa walka dwóch członków obu gildii.
  await pool.query("UPDATE character_mail SET sender_label='Stara' WHERE sender_label='Wojna'");
  await declare();
  await expire();
  await stats(high,1);await stats(low,100000);
  {
   let resume;const gate=new Promise(done=>resume=done);gates.push(resume);let atMail;
   const reached=new Promise(done=>atMail=done);let mails=0;
   const paused={connect:async()=>{const client=await pool.connect();return {release:()=>client.release(),query:async(sql,args)=>{
    const result=await client.query(sql,args);
    if(sql.startsWith('INSERT INTO character_mail')&&++mails===1){atMail();await gate;}
    return result;
   }};}};
   const settling=timeout(settleGuildWars(paused),8000,'rozliczenie 2 wisi');
   settling.catch(()=>{});
   await timeout(reached,4000,'rozliczenie 2 nie doszło do pierwszej poczty');
   let fightDone=false;
   const fight=timeout(fightOnMap(pool,low.account.id,low.hero.id,{opponentId:high.hero.id,operationId:randomUUID()},()=>0).finally(()=>{fightDone=true;}),8000,'walka 2 wisi');
   fight.catch(()=>{});
   // Walka blokuje niskie id, potem czeka na wysokie id albo na wiersz wojny.
   await timeout((async()=>{while(!fightDone&&!(await lockWait()))await new Promise(next=>setTimeout(next,20));})(),4000,'walka 2 ani nie czeka, ani się nie skończyła');
   resume();
   const [fightResult,settleCount]=await settledPair(fight,settling);
   assert.equal(settleCount,1);
   assert.equal(fightResult.outcome,'win');
   assert.equal(fightResult.war,null);
   const rows=await warMails();
   assert.equal(new Set(rows.map(r=>r.recipient_id)).size,rows.length,'poczta wojenna bez duplikatów');
   assert.equal(rows.length,4,'dokładnie po jednym raporcie dla każdego z 4 członków obu gildii');
   const afterSecond=sumRewards(await guildRewards());
   assert.deepEqual({exp:afterSecond.exp-rewardBefore.exp,points:afterSecond.points-rewardBefore.points},{exp:10000n,points:200},'dwie wojny to dwie nagrody, bez podwojenia');
   assert.equal(await settleGuildWars(pool),0,'drugie rozliczenie nic nie robi');
   assert.equal((await warMails()).length,4,'drugie rozliczenie nie wysyła poczty ponownie');
   assert.deepEqual(sumRewards(await guildRewards()),afterSecond,'drugie rozliczenie nie wypłaca nagrody ponownie');
   assert.equal((await pool.query('SELECT score_a,score_b FROM guild_wars WHERE guild_a=$1 AND guild_b=$2',[ga,gb])).rows[0].score_a,1);
  }
 // 3. Dwie wojny gildii X mijają naraz; po raporcie z pierwszej startuje walka członka X z członkiem drugiego przeciwnika (niższe id, więc blokowany pierwszy).
  await pool.query("UPDATE character_mail SET sender_label='Stara' WHERE sender_label='Wojna'");
  await pool.query('DELETE FROM pvp_map_fights WHERE attacker_id=ANY($1::uuid[])',[[low.hero.id,high.hero.id]]);
  {
   let third=await make('gwdf_e');for(let i=0;third.hero.id>high.hero.id;i++)third=await make('gwdf_e'+i);
   await place(third);await stats(third,100000);await stats(high,1);
   const gc=await guild('Z'+s,third,[third]);
   // Obie wojny wygasają dopiero po obu wypowiedzeniach, bo wypowiedzenie samo rozlicza minione.
   await declare();
   await declareWar(pool,third.account.id,third.hero.id,{tag:'X'+s});await pool.query("DELETE FROM character_mail WHERE sender_label='Wojna'");
   await expire();
   await pool.query("UPDATE guild_wars SET ends_at=clock_timestamp()-interval '500 milliseconds',score_a=1,score_b=0 WHERE guild_a=$1 AND status='active'",[gc]);
   let resume;const gate=new Promise(done=>resume=done);gates.push(resume);let atMail;
   const reached=new Promise(done=>atMail=done);let mails=0;
   const paused={connect:async()=>{const client=await pool.connect();return {release:()=>client.release(),query:async(sql,args)=>{
    const result=await client.query(sql,args);
    if(sql.startsWith('INSERT INTO character_mail')&&++mails===1){atMail();await gate;}
    return result;
   }};}};
   const settling=timeout(settleGuildWars(paused),8000,'rozliczenie 3 wisi');
   settling.catch(()=>{});
   await timeout(reached,4000,'rozliczenie 3 nie doszło do pierwszej poczty');
   let fightDone=false;
   const fight=timeout(fightOnMap(pool,third.account.id,third.hero.id,{opponentId:high.hero.id,operationId:randomUUID()},()=>0).finally(()=>{fightDone=true;}),8000,'walka 3 wisi');
   fight.catch(()=>{});
   await timeout((async()=>{while(!fightDone&&!(await lockWait()))await new Promise(next=>setTimeout(next,20));})(),4000,'walka 3 ani nie czeka, ani się nie skończyła');
   resume();
   const [fightResult,settleCount]=await settledPair(fight,settling);
   assert.equal(settleCount,2);
   assert.equal(fightResult.war,null);
   assert.equal((await warMails()).length,7,'po jednym raporcie z każdej wojny dla każdego adresata');
  }
  // 4. Samotny lider rozwiązuje gildię, a w tym czasie mija jej wojna. Rozliczenie nie może czekać na lidera z zablokowanym wierszem wojny,
  // bo usunięcie gildii kaskaduje na ten wiersz (dlatego SAVEPOINT i NOWAIT w settleEndedWars).
  {
   const solo=await make('gwdf_f'),rival=await make('gwdf_g');
   const gw=await guild('W'+s,solo,[solo]);await guild('V'+s,rival,[rival]);
   await declareWar(pool,solo.account.id,solo.hero.id,{tag:'V'+s});
   let resume;const gate=new Promise(done=>resume=done);gates.push(resume);let atDelete;
   const reached=new Promise(done=>atDelete=done);
   const paused={connect:async()=>{const client=await pool.connect();return {release:()=>client.release(),query:async(sql,args)=>{
    if(sql.startsWith('DELETE FROM guilds')){atDelete();await gate;}
    return client.query(sql,args);
   }};}};
   const leaving=timeout(changeGuildMember(paused,solo.account.id,solo.hero.id,{action:'leave'}),8000,'rozwiązanie gildii wisi');
   leaving.catch(()=>{});
   await timeout(reached,4000,'rozwiązanie gildii nie doszło do usunięcia');
   await pool.query("UPDATE guild_wars SET ends_at=clock_timestamp()-interval '1 second' WHERE guild_a=$1 AND status='active'",[gw]);
   let settled=false;
   const settling=timeout(settleGuildWars(pool).finally(()=>{settled=true;}),8000,'rozliczenie 4 wisi');
   settling.catch(()=>{});
   await timeout((async()=>{while(!settled&&!(await lockWait()))await new Promise(next=>setTimeout(next,20));})(),4000,'rozliczenie 4 ani nie czeka, ani się nie skończyło');
   assert.equal(settled,false,'rozliczenie czeka na lidera, nie pomija wojny');
   resume();
   const [,settleCount]=await settledPair(leaving,settling);
   assert.equal(settleCount,0,'wojna znika razem z gildią');
   assert.equal((await pool.query('SELECT 1 FROM guilds WHERE id=$1',[gw])).rowCount,0);
  }
 }finally{for(const open of gates)open();await pool.end();}
});
