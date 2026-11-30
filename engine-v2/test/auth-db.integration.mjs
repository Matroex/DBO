import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {makeServer} from '../src/server.mjs';
import {once} from 'node:events';
test('database-backed account lifecycle',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const server=makeServer({pool}).listen(0,'127.0.0.1');
 try{
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port+'/api/v1';
  const post=(path,data,token)=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data)});
  assert.equal((await fetch(base+'/ready')).status,200);
  const login='ci_'+Date.now();
  assert.equal((await post('/auth/register',{login,password:'test-password'})).status,201);
  assert.equal((await post('/auth/register',{login,password:'test-password'})).status,409);
  assert.equal((await post('/auth/login',{login,password:'wrong-password'})).status,401);
  const r=await post('/auth/login',{login,password:'test-password'});assert.equal(r.status,200);
  const {token}=await r.json();
  const me=()=>fetch(base+'/auth/me',{headers:{Authorization:'Bearer '+token}});
  assert.deepEqual((await (await me()).json()).roles,['player']);
  const {id}=await (await me()).json();
  await pool.query("UPDATE sessions SET expires_at=now()-interval '1 second' WHERE account_id=$1",[id]);
  assert.equal((await me()).status,401);
  const renewed=await post('/auth/login',{login,password:'test-password'});assert.equal(renewed.status,200);
  const fresh=(await renewed.json()).token;
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM sessions WHERE account_id=$1',[id])).rows[0].n,1);
  assert.equal((await post('/auth/logout',{},fresh)).status,200);
  assert.equal((await fetch(base+'/auth/me',{headers:{Authorization:'Bearer '+fresh}})).status,401);
  assert.equal((await me()).status,401);
 }finally{await new Promise(resolve=>server.close(resolve));await pool.end();}
});
