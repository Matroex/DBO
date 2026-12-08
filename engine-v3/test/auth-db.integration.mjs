import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {makeServer} from '../src/server.mjs';
import {once} from 'node:events';
import {newTotpSecret,totpCode} from '../src/auth/totp.mjs';
test('database-backed account lifecycle',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const server=makeServer({pool}).listen(0,'127.0.0.1');
 try{
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port+'/api/v1';
  const post=(path,data,token)=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data)});
  assert.equal((await fetch(base+'/ready')).status,200);
  const login='ci_'+Date.now();
  assert.equal((await post('/auth/register',{login,password:'test-password'})).status,400);
  assert.equal((await post('/auth/register',{login,password:'test-password',acceptTerms:true})).status,201);
  assert.equal((await post('/auth/register',{login,password:'test-password',acceptTerms:true})).status,409);
  assert.ok((await pool.query('SELECT 1 FROM accounts WHERE login=$1 AND terms_version IS NOT NULL AND terms_accepted_at IS NOT NULL',[login])).rowCount);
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
  // Drugi składnik: bez kodu i ze złym kodem nie ma sesji, a użyty kod nie działa drugi raz.
  const secret=newTotpSecret();
  await pool.query('UPDATE accounts SET totp_secret=$2 WHERE id=$1',[id,secret]);
  const signIn=async code=>{const r=await post('/auth/login',{login,password:'test-password',code});return {status:r.status,...await r.json()};};
  assert.equal((await signIn()).error,'totp_required');
  assert.equal((await signIn('abc')).error,'invalid_code');
  const code=totpCode(secret,Math.floor(Date.now()/30000));
  assert.equal((await signIn(code)).status,200);
  assert.equal((await signIn(code)).error,'invalid_code');
 }finally{await new Promise(resolve=>server.close(resolve));await pool.end();}
});

test('e-mail confirmation, password change and password reset',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL}),inbox=[];
 const server=makeServer({pool,trustProxy:true,mailer:async(purpose,to,token)=>inbox.push({purpose,to,token})}).listen(0,'127.0.0.1');
 try{
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port+'/api/v1';let ip=0;
  // Każde żądanie z innego adresu, żeby test nie wpadł w limit prób.
  const post=async(path,data,token)=>{ip++;const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json','X-Real-IP':'10.9.'+Math.floor(ip/250)+'.'+(ip%250+1),...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data)});return {status:r.status,body:await r.json()};};
  const stamp=Date.now(),login='mail_'+stamp,email='mail_'+stamp+'@example.test';
  const wait=async n=>{for(let i=0;i<100&&inbox.length<n;i++)await new Promise(r=>setTimeout(r,20));assert.equal(inbox.length,n);return inbox[n-1];};
  const signIn=async password=>(await post('/auth/login',{login,password})).body.token;
  const me=async token=>{const r=await fetch(base+'/auth/me',{headers:{Authorization:'Bearer '+token}});return {status:r.status,body:await r.json()};};

  assert.equal((await post('/auth/register',{login,password:'first-password',email,acceptTerms:true})).body.emailSent,true);
  const verify=await wait(1);assert.equal(verify.purpose,'verify_email');
  // Przed potwierdzeniem adresu nie ma ani na koncie, ani w resecie hasła.
  let token=await signIn('first-password');assert.equal((await me(token)).body.email,null);
  assert.equal((await post('/auth/password/forgot',{email})).status,200);
  await new Promise(r=>setTimeout(r,200));assert.equal(inbox.length,1);
  assert.equal((await post('/auth/password/reset',{token:verify.token,password:'other-password'})).status,400);
  assert.equal((await post('/auth/email/verify',{token:verify.token})).status,200);
  assert.equal((await post('/auth/email/verify',{token:verify.token})).status,400);
  assert.equal((await me(token)).body.email,email);

  const other=await signIn('first-password');
  assert.equal((await post('/auth/password',{current:'wrong-password',password:'second-password'},token)).status,403);
  assert.equal((await post('/auth/password',{current:'first-password',password:'second-password'},token)).status,200);
  assert.equal((await me(token)).status,200);assert.equal((await me(other)).status,401);
  assert.equal(await signIn('first-password'),undefined);

  assert.equal((await post('/auth/password/forgot',{email:email.toUpperCase()})).status,200);
  const reset=await wait(2);assert.equal(reset.to,email);
  assert.equal((await post('/auth/password/forgot',{email})).status,200);
  assert.equal((await post('/auth/password/forgot',{email:'nobody_'+email})).status,200);
  await new Promise(r=>setTimeout(r,200));assert.equal(inbox.length,2);
  assert.equal((await post('/auth/password/reset',{token:reset.token,password:'third-password'})).status,200);
  assert.equal((await post('/auth/password/reset',{token:reset.token,password:'again-password'})).status,400);
  assert.equal((await me(token)).status,401);
  token=await signIn('third-password');assert.ok(token);

  // Cudzego, potwierdzonego adresu nie da się przejąć.
  const second='other_'+stamp;
  await post('/auth/register',{login:second,password:'test-password',email,acceptTerms:true});
  assert.equal((await post('/auth/email/verify',{token:(await wait(3)).token})).status,409);
 }finally{await new Promise(resolve=>server.close(resolve));await pool.end();}
});
