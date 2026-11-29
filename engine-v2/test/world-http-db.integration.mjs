import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import pg from 'pg';
import {makeServer} from '../src/server.mjs';
import {AuthService} from '../src/auth/service.mjs';
import {createWorldApi} from '../src/client/world-api.mjs';
import {createWorldSession} from '../src/client/world-session.mjs';

test('authenticated world HTTP lifecycle restores position, battle and rewards',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 // Deliberately deny movement and portals until production map adapters exist.
 const worldTestAdapters={movement:{loadGeometry:async()=>null,loadMoveSpeedPct:async()=>0,maxElapsedMs:100},portals:{resolvePortal:async()=>null}};
 const server=makeServer({pool,worldLab:true,worldTestAdapters,onInternalError:error=>console.error('World integration internal error:',error.stack??error.message)}).listen(0,'127.0.0.1');
 try{
 await once(server,'listening');
 const baseUrl='http://127.0.0.1:'+server.address().port;
 const auth=new AuthService(pool),login='worldhttp_'+randomUUID().replaceAll('-','').slice(0,20),password='test-password';
 await auth.register(login,password);
 let token=await auth.login(login,password);
 assert.ok(token);
 const response=await fetch(baseUrl+'/api/v1/characters',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({name:'World HTTP Test',raceId:'saiyan'})});
 assert.equal(response.status,201);
 const {id}=await response.json();
 const api=createWorldApi({baseUrl,getToken:()=>token});
 const initial=await api.position(id);
 assert.equal(initial.position.mapId,'laguna');assert.equal(initial.position.x,720);assert.equal(initial.position.y,550.4);
 await assert.rejects(api.start(id,'forest:mob:0'),/encounter_access_denied/);
 // Test-only setup: a trusted encounter location and high stats, not client commands.
 await pool.query('UPDATE character_stats SET value=100000 WHERE character_id=$1',[id]);
 await pool.query("UPDATE character_world_location SET map_id='forest',encounter_zone='mob',position_x=100,position_y=100,position_at=clock_timestamp() WHERE character_id=$1",[id]);
 const session=createWorldSession(api,id);
 await session.recover();
 const started=await session.start('forest:mob:0');
 assert.equal(started.battle.status,'running');
 const battleId=started.battle.id;
 // Backdate all event clocks together in this disposable fixture to avoid a real-time sleep.
 const {rows:[row]}=await pool.query('SELECT state FROM active_world_battles WHERE id=$1',[battleId]);
 const state=row.state,offset=30000;
 for(const key of ['started','processedThrough','nextHeroAttack','nextRegen','nextZenUse','nextBossRegen'])if(typeof state[key]==='number')state[key]-=offset;
 for(const e of state.enemies)for(const key of ['nextAttack','nextBleedAt','stunnedUntil'])if(typeof e[key]==='number'&&e[key]>0)e[key]-=offset;
 for(const key of ['nextWaveAt','nextGreenAt','greenUntil'])if(typeof state.hero[key]==='number'&&state.hero[key]>0)state.hero[key]-=offset;
 await pool.query('UPDATE active_world_battles SET state=$2::jsonb WHERE id=$1',[battleId,JSON.stringify(state)]);
 await auth.logout(token);
 token=await auth.login(login,password);
 const resumed=createWorldSession(api,id);
 const recovered=await resumed.recover();
 assert.equal(recovered.battle.id,battleId);
 assert.equal(recovered.position.mapId,'forest');
 assert.ok(recovered.battle.kills>0);
 assert.ok(BigInt(recovered.battle.earnedXp)>0n);
 const stopped=await resumed.stop();
 assert.equal(stopped.battle.status,'finished');
 const claimed=await resumed.claim([]);
 assert.equal(claimed.battle.lootClaimed,true);
 const replay=await api.claim(id,battleId,[]);
 assert.equal(replay.replayed,true);
 const final=await createWorldSession(api,id).recover();
 assert.equal(final.battle.id,battleId);assert.equal(final.battle.lootClaimed,true);
 assert.equal(final.position.x,100);
 }finally{await new Promise(resolve=>server.close(resolve));await pool.end();}
});
