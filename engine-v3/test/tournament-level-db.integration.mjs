import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {enrollTournament} from '../src/battle/tournament-enrollment.mjs';
import {settleTournament} from '../src/battle/tournament-settlement.mjs';
test('characters above level 100 can enroll and finish their tournament',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=randomUUID().slice(0,8);
  const account=await auth.register('tour_lvl_'+suffix,'test-password');
  // Own day, so the other tournament tests sharing this database do not collide.
  const day='2099-03-03',clock=phase=>async()=>({day,phase});
  for(const [slot,level,category] of [[1,101,'101-149'],[2,1000000,'500+']]){
   const hero=await chars.create(account.id,{name:'Lvl'+slot+' '+suffix,raceId:'saiyan'});
   await pool.query('UPDATE characters SET level=$2 WHERE id=$1',[hero.id,level]);
   await pool.query("UPDATE wallets SET balance=10000 WHERE character_id=$1 AND currency_id='gold'",[hero.id]);
   const entry=await enrollTournament(pool,account.id,hero.id,category,{clock:clock('open')});
   const {rows}=await pool.query('SELECT level FROM tournament_entrants WHERE tournament_id=$1 AND character_id=$2',[entry.tournamentId,hero.id]);
   assert.deepEqual(rows,[{level}]);
   const {result}=await settleTournament(pool,day,category,{clock:clock('closed'),random:()=>.5});
   assert.equal(result.start.find(x=>x.id===hero.id).level,level);
  }
 }finally{await pool.end();}
});
