import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {Readable} from 'node:stream';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {sessionHash} from '../src/auth/credentials.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {worldPresenceHandler,PRESENCE_REFRESH_SECONDS} from '../src/battle/world-presence.mjs';

test('a presence poll writes only when the stored heartbeat is stale or changed',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const suffix=Date.now().toString(36).slice(-4).toUpperCase();
  const account=await new AuthService(pool).register('hb_'+suffix,'test-password');
  const hero=await new CharacterService(pool).create(account.id,{name:'hb '+suffix,raceId:'saiyan'});
  await pool.query("UPDATE character_world_location SET map_id='heartbeat-test',position_x=10,position_y=10,position_at=now() WHERE character_id=$1",[hero.id]);
  const session=async()=>{
   const token=randomBytes(32).toString('base64url');
   await pool.query("INSERT INTO sessions(token_hash,account_id,expires_at) VALUES($1,$2,now()+interval '1 hour')",[sessionHash(token),account.id]);
   return token;
  };
  const handler=worldPresenceHandler({authenticate:async()=>({id:account.id})},pool);
  const poll=async token=>(await handler(Object.assign(Readable.from([Buffer.from('{}')]),{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'}}),`/api/v1/characters/${hero.id}/world-presence`)).status;
  // xmin zmienia zapis, xmax zmienia sama blokada wiersza; jedno i drugie kończy się fsync przy COMMIT.
  const marks=async token=>(await pool.query(`SELECT p.xmin::text||'/'||p.xmax::text AS presence,s.xmax::text AS session,p.token_hash,extract(epoch FROM clock_timestamp()-p.seen_at)::float AS age
    FROM sessions s JOIN character_world_presence p ON p.account_id=s.account_id WHERE s.token_hash=$1`,[sessionHash(token)])).rows[0];
  const token=await session();
  assert.equal(await poll(token),200);
  const written=await marks(token);
  assert.equal(await poll(token),200);
  const repeated=await marks(token);
  assert.deepEqual([repeated.presence,repeated.session],[written.presence,written.session]);

  await pool.query("UPDATE character_world_presence SET seen_at=seen_at-($2::int*interval '1 second') WHERE account_id=$1",[account.id,PRESENCE_REFRESH_SECONDS+1]);
  assert.equal(await poll(token),200);
  assert.ok((await marks(token)).age<PRESENCE_REFRESH_SECONDS,'a stale heartbeat is refreshed');

  const second=await session();
  assert.equal(await poll(second),200);
  assert.equal((await marks(second)).token_hash,sessionHash(second),'a new session takes over at once');

  await pool.query('UPDATE sessions SET expires_at=now() WHERE token_hash=$1',[sessionHash(second)]);
  assert.equal(await poll(second),401,'a fresh heartbeat does not keep an expired session in');
 }finally{await pool.end();}
});
