import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {declareWar,settleGuildWars} from '../src/character/guild-wars.mjs';
import {fightOnMap} from '../src/battle/pvp-map.mjs';

test('war mails reach exactly the members of both guilds, and a duel never settles an expired war',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),s=Date.now().toString(36).slice(-4).toUpperCase();
  const make=async login=>{const account=await auth.register(login+s,'test-password');return {account,id:(await chars.create(account.id,{name:login+' '+s,raceId:'saiyan'})).id};};
  const a=await make('wm_a'),a2=await make('wm_a2'),b=await make('wm_b'),b2=await make('wm_b2');
  await make('wm_out');
  const guild=async(tag,members)=>{
   const {rows:[g]}=await pool.query('INSERT INTO guilds(name,tag,leader_id) VALUES($1,$2,$3) RETURNING id',['Gildia '+tag,tag,members[0].id]);
   // Wstawiani od najwyższego id: bez sortowania rozliczenie brałoby adresatów w odwrotnej kolejności niż walka (patrz koniec testu).
   for(const m of [...members].sort((x,y)=>y.id.localeCompare(x.id)))await pool.query('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[g.id,m.id]);
   return g.id;
  };
  const A='A'+s,B='B'+s;
  await guild(A,[a,a2]);await guild(B,[b,b2]);
  await pool.query("UPDATE character_world_location SET map_id='laguna',position_x=164,position_y=228 WHERE character_id=ANY($1::uuid[])",[[a.id,b.id]]);
  // Cała poczta od „Wojna” w bazie, więc list do kogoś spoza gildii też by tu był.
  const takeMail=async()=>{
   const {rows}=await pool.query("DELETE FROM character_mail WHERE sender_label='Wojna' RETURNING recipient_id,sender_id,kind,subject,body,attachment,action");
   return rows.sort((x,y)=>x.recipient_id.localeCompare(y.recipient_id));
  };
  const mails=(members,subject,body)=>members.map(m=>({recipient_id:m.id,sender_id:null,kind:'report',subject,body,attachment:null,action:null}));
  const sorted=list=>list.sort((x,y)=>x.recipient_id.localeCompare(y.recipient_id));
  const label=tag=>'Gildia '+tag+' ['+tag+']';
  const text='Wojna trwa 60 min. Wygrany pojedynek PvP z członkiem tej gildii to punkt; cooldown ataku na wroga spada do 5 min.';

  await declareWar(pool,a.account.id,a.id,{tag:B});
  assert.deepEqual(await takeMail(),sorted([
   ...mails([b,b2],'Wojna: '+label(A)+' wypowiada wam wojnę','Gildia '+label(A)+' wypowiedziała wam wojnę.\n'+text),
   ...mails([a,a2],'Wojna z gildią '+label(B),'Wypowiedziano wojnę gildii '+label(B)+'.\n'+text),
  ]));

  const end=(scoreA,scoreB)=>pool.query("UPDATE guild_wars SET score_a=$1,score_b=$2,ends_at=clock_timestamp()-interval '1 second' WHERE status='active'",[scoreA,scoreB]);
  const status=async()=>(await pool.query('SELECT status FROM guild_wars ORDER BY started_at DESC LIMIT 1')).rows[0].status;
  await end(2,1);
  // Wojna minęła, a timer jeszcze nie ruszył: walka przechodzi bez punktu, rozliczenie i poczta zostają dla timera.
  const duel=await fightOnMap(pool,a.account.id,a.id,{opponentId:b.id,operationId:randomUUID()});
  assert.equal(duel.war,null);
  assert.equal(await status(),'active');
  assert.deepEqual(await takeMail(),[]);

  assert.equal(await settleGuildWars(pool),1);
  assert.equal(await status(),'finished');
  assert.deepEqual(await takeMail(),sorted([
   ...mails([a,a2],'Wojna gildii: zwycięstwo','Wojna z gildią '+label(B)+' zakończona.\nWynik: zwycięstwo (2 : 1)\nNagroda: +5000 EXP dla gildii i +100 punktów rozwoju planety.'),
   ...mails([b,b2],'Wojna gildii: porażka','Wojna z gildią '+label(A)+' zakończona.\nWynik: porażka (1 : 2)'),
  ]));

  await declareWar(pool,a.account.id,a.id,{tag:B});await takeMail();
  await end(1,1);
  assert.equal(await settleGuildWars(pool),1);
  assert.deepEqual(await takeMail(),sorted([
   ...mails([a,a2],'Wojna gildii: remis','Wojna z gildią '+label(B)+' zakończona.\nWynik: remis (1 : 1)'),
   ...mails([b,b2],'Wojna gildii: remis','Wojna z gildią '+label(A)+' zakończona.\nWynik: remis (1 : 1)'),
  ]));
 // Walka w obrębie jednej gildii blokuje obie postacie po id. Rozliczenie musi brać adresatów w tej samej kolejności, inaczej 40P01.
  await declareWar(pool,a.account.id,a.id,{tag:B});
  await end(0,0);
  const [low,high]=[a.id,a2.id].sort();
  const duelling=await pool.connect();
  try{
   const lock=id=>duelling.query('SELECT 1 FROM characters WHERE id=$1 FOR UPDATE',[id]);
   await duelling.query('BEGIN');await lock(low);
   let done=false;
   const settling=settleGuildWars(pool).finally(()=>{done=true;});
   settling.catch(()=>{});
   const blocked="SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'";
   while(!done&&!(await pool.query(blocked)).rowCount)await new Promise(next=>setTimeout(next,20));
   assert.equal(done,false,'rozliczenie powinno czekać na walczących');
   await lock(high);
   await duelling.query('COMMIT');
   assert.equal(await settling,1);
  }finally{await duelling.query('ROLLBACK');duelling.release();}
 }finally{await pool.end();}
});
