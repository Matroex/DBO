import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {enrollTournament} from '../src/battle/tournament-enrollment.mjs';
import {settleTournament} from '../src/battle/tournament-settlement.mjs';

// [L22] Quest PvP po turnieju: jeden UPDATE na gracza, postęp jak przy UPDATE po każdej wygranej walce.
test('tournament settlement records each player PvP wins once',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=randomUUID().slice(0,8);
  const day='2099-02-03',clock=phase=>async()=>({day,phase});
  const heroes=[];
  for(let i=0;i<32;i++){
   const account=await auth.register('hunt'+i+'_'+suffix,'test-password');
   const hero=await chars.create(account.id,{name:'Hunt '+suffix+' '+i,raceId:'saiyan'});
   await pool.query("UPDATE wallets SET balance=10000 WHERE character_id=$1 AND currency_id='gold'",[hero.id]);
   await enrollTournament(pool,account.id,hero.id,'1-20',{clock:clock('open')});
   heroes.push(hero.id);
  }
  // [quest, cel, postęp przed, przyjęty, odebrany]; cel 2 sprawdza limit przy sumie większej niż brakuje.
  const quests=[['wide',100,3,true,false],['capped',2,0,true,false],['idle',100,1,false,false],['done',100,1,true,true]];
  for(const id of heroes)for(const [quest,count,progress,accepted,claimed] of quests)
   await pool.query("INSERT INTO character_hunter_quests(character_id,day,quest_id,data,progress,accepted,claimed) VALUES($1,(now() AT TIME ZONE 'Europe/Warsaw')::date,$2,$3::jsonb,$4,$5,$6)",[id,quest,JSON.stringify({type:'pvp',count}),progress,accepted,claimed]);
  const sql=[];
  const counted={connect:async()=>{const c=await pool.connect();return {query:(text,values)=>{sql.push(text);return c.query(text,values);},release:()=>c.release()};}};
  const {result}=await settleTournament(counted,day,'1-20',{clock:clock('closed')});
  const wins=new Map(heroes.map(id=>[id,0]));
  for(const match of result.rounds.flat())if(wins.has(match.winnerId))wins.set(match.winnerId,wins.get(match.winnerId)+1);
  const {rows}=await pool.query('SELECT character_id,quest_id,progress::int FROM character_hunter_quests WHERE character_id=ANY($1::uuid[])',[heroes]);
  assert.equal(rows.length,heroes.length*quests.length);
  for(const row of rows){
   const won=wins.get(row.character_id);
   assert.equal(row.progress,{wide:3+won,capped:Math.min(won,2),idle:1,done:1}[row.quest_id],row.quest_id+' '+won);
  }
  const winners=[...wins.values()].filter(Boolean).length,fights=[...wins.values()].reduce((sum,n)=>sum+n,0);
  const updates=sql.filter(text=>text.includes('UPDATE character_hunter_quests')).length;
  t.diagnostic(JSON.stringify({playerWins:fights,winners,hunterUpdates:updates,queries:sql.length}));
  assert.equal(fights,31);
  assert.equal(updates,winners);
 }finally{await pool.end();}
});
