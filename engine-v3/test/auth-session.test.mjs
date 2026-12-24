import test from 'node:test';
import assert from 'node:assert/strict';
import {authHandler} from '../src/auth/http.mjs';
import {AuthService} from '../src/auth/service.mjs';
import {createMailer} from '../src/auth/mailer.mjs';
import {chatText} from '../src/character/chat.mjs';
import {matchTotp,newTotpSecret,totpCode} from '../src/auth/totp.mjs';

const send=(handler,path,body,ip='1.1.1.1')=>handler({method:'POST',headers:{'content-type':'application/json'},socket:{remoteAddress:ip},async *[Symbol.asyncIterator](){yield Buffer.from(JSON.stringify(body));}},'/api/v1/auth/'+path);

test('authenticator codes follow RFC 6238 with one step of clock drift',()=>{
 const secret='GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
 assert.equal(totpCode(secret,1),'287082');
 assert.equal(totpCode(secret,Math.floor(1111111109/30)),'081804');
 assert.equal(matchTotp(secret,'287082',59000),1);
 assert.equal(matchTotp(secret,'287082',89000),1);
 assert.equal(matchTotp(secret,'287082',150000),null);
 assert.equal(matchTotp(secret,' 87082',59000),null);
 assert.match(newTotpSecret(),/^[A-Z2-7]{32}$/);
});

test('wrong passwords and codes lock one login across addresses',async()=>{
 const handler=authHandler({login:async(login,password,{code})=>{
  if(password!=='right')return null;
  if(code==='')throw Error('totp_required');
  if(code!=='123456')throw Error('invalid_code');
  return 'session';
 }});
 let ip=0;const attempt=(login,password,code)=>send(handler,'login',{login,password,code},'10.0.0.'+ip++);
 for(let i=0;i<12;i++)assert.equal((await attempt('boss','right')).body.error,'totp_required');
 for(let i=0;i<9;i++)assert.equal((await attempt('boss','wrong')).status,401);
 assert.equal((await attempt('boss','right','123456')).status,200);
 for(let i=0;i<5;i++)await attempt('boss','wrong');
 for(let i=0;i<5;i++)assert.equal((await attempt('boss','right','000000')).body.error,'invalid_code');
 assert.equal((await attempt('BOSS','right','123456')).status,429);
 assert.equal((await attempt('other','right','123456')).status,200);
});

test('one address creates at most ten accounts an hour and registration can be closed',async(t)=>{
 t.mock.timers.enable({apis:['Date'],now:1});
 const auth={register:async login=>({id:1,login})},body={login:'newbie',password:'long-enough',acceptTerms:true};
 const handler=authHandler(auth);
 assert.deepEqual(await send(authHandler(auth),'register',{...body,acceptTerms:'yes'}),{status:400,body:{error:'terms_required'}});
 for(let i=0;i<10;i++){assert.equal((await send(handler,'register',body)).status,201);t.mock.timers.tick(61000);}
 assert.equal((await send(handler,'register',body)).status,429);
 assert.equal((await send(handler,'register',body,'2.2.2.2')).status,201);
 t.mock.timers.tick(3600000);
 assert.equal((await send(handler,'register',body)).status,201);
 assert.deepEqual(await send(authHandler(auth,{registrationOpen:false}),'register',body),{status:403,body:{error:'registration_closed'}});
});

test('chat accepts short plain text and rejects control or direction characters',()=>{
 assert.equal(chatText('  Kupię miecz  '),'Kupię miecz');
 for(const value of ['','   ','a'.repeat(201),'dwie\nlinie','odwrót'+String.fromCharCode(0x202e)+'tekst',null,5])assert.equal(chatText(value),null);
});

test('touch route extends a live session and rejects a dead one',async()=>{
 let alive=true;const sql=[];
 const service=new AuthService({query:async(text)=>{sql.push(text);return {rowCount:alive?1:0};}});
 const handler=authHandler(service),req={method:'POST',headers:{authorization:'Bearer '+'a'.repeat(43)},socket:{}};
 assert.equal((await handler(req,'/api/v1/auth/touch')).status,200);
 assert.match(sql[0],/1 hour.*expires_at>now\(\)/);
 alive=false;
 assert.equal((await handler(req,'/api/v1/auth/touch')).status,401);
 assert.equal((await handler({...req,headers:{}},'/api/v1/auth/touch')).status,401);
});

test('mail is off online without a key and logged only locally',async()=>{
 assert.equal(createMailer({DBO_PUBLIC_HOST:'gra.example'}),null);
 const lines=[];await createMailer({},{local:true,log:line=>lines.push(line)})('reset_password','a@example.test','T'.repeat(43));
 assert.match(lines[0],/http:\/\/localhost:3000\/play#reset=T{43}$/);
 const sent=[];await createMailer({DBO_PUBLIC_HOST:'gra.example',DBO_MAIL_API_KEY:'k',DBO_MAIL_FROM:'gra@example.test'},{fetchImpl:async(url,options)=>{sent.push([url,JSON.parse(options.body)]);return {ok:true};}})('verify_email','a@example.test','V'.repeat(43));
 assert.match(sent[0][1].textContent,/https:\/\/gra\.example\/play#verify=V{43}/);
 const handler=authHandler(new AuthService({}));
 const req={method:'POST',headers:{'content-type':'application/json'},socket:{},async *[Symbol.asyncIterator](){yield Buffer.from('{"email":"a@example.test"}');}};
 assert.deepEqual(await handler(req,'/api/v1/auth/password/forgot'),{status:503,body:{error:'mail_unavailable'}});
});

test('slow mail frees the scrypt slot and concurrent sends stay capped',async()=>{
 const pending=[],errors=[],sql=[];let broken=false,fresh=false,sends=0;
 const db={query:async text=>{sql.push(text);return {rowCount:fresh?1:0};}};
 const auth=Object.assign(new AuthService({query:async()=>({})},{mailer:()=>{sends++;return broken?Promise.reject(Error('brevo')):new Promise(resolve=>pending.push(resolve));}}),{
  register:async login=>({id:login,login}),
  login:async()=>'session',
  authenticate:async()=>({id:1}),
  passwordHashFor:async()=>'hash',
  locked:async(id,work)=>work(db)
 });
 const handler=authHandler(auth,{onError:e=>errors.push(e.message)});let n=0;
 const ip=()=>'10.1.0.'+n++;
 const register=()=>send(handler,'register',{login:'slow'+n,password:'long-enough',acceptTerms:true,email:'a@example.test'},ip());
 const change=()=>handler({method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+'a'.repeat(43)},socket:{remoteAddress:ip()},async *[Symbol.asyncIterator](){yield Buffer.from('{"password":"long-enough","email":"a@example.test"}');}},'/api/v1/auth/email');
 const tick=()=>new Promise(resolve=>setImmediate(resolve));
 const waiting=[register(),register(),change(),change()];await tick();
 assert.equal((await send(handler,'login',{login:'hero',password:'long-enough'},ip())).status,200);
 for(let i=0;i<12;i++){waiting.push(register());await tick();}
 assert.equal(sends,16);
 // Pełna pula poczty działa jak błąd wysyłki: konto zostaje, stary link też, nowy nie powstaje.
 sql.length=0;
 assert.equal((await register()).body.emailSent,false);
 assert.deepEqual(await change(),{status:502,body:{error:'mail_failed'}});
 assert.deepEqual(errors,['mail_pool_full','mail_failed','mail_pool_full','mail_failed']);
 assert.equal(sql.filter(text=>!text.startsWith('SELECT')).length,0);
 // Świeży link nie potrzebuje miejsca w puli.
 fresh=true;
 assert.equal((await change()).status,200);
 fresh=false;
 assert.equal(sends,16);
 pending.splice(0).forEach(resolve=>resolve());
 assert.deepEqual((await Promise.all(waiting)).map(r=>r.status),[201,201,200,200,...Array(12).fill(201)]);
 // Nieudana wysyłka i nieudany zapis linku też zwalniają miejsce.
 broken=true;
 for(let i=0;i<20;i++)assert.equal((await change()).status,502);
 assert.equal(sends,36);
 const query=db.query;db.query=async text=>{if(text.startsWith('INSERT'))throw Error('db_down');return {rowCount:0};};
 for(let i=0;i<20;i++)await assert.rejects(change(),/db_down/);
 db.query=query;broken=false;
 const last=change();await tick();pending.splice(0).forEach(resolve=>resolve());
 assert.equal((await last).status,200);
 assert.equal(sends,37);
});

test('at most four password hashes run at once, also after mail was sent',async()=>{
 const pending=[];let fail=false;
 const handler=authHandler({
  mailer:true,
  register:async login=>({id:1,login}),
  sendLink:async()=>{if(fail)throw Error('mail_failed');return true;},
  login:()=>new Promise(resolve=>pending.push(resolve))
 });
 for(const [i,failing] of [false,false,false,true,true].entries()){
  fail=failing;
  assert.equal((await send(handler,'register',{login:'mail'+i,password:'long-enough',acceptTerms:true,email:'a@example.test'},'10.3.0.'+i)).body.emailSent,!failing);
 }
 const attempt=i=>send(handler,'login',{login:'hero'+i,password:'long-enough'},'10.2.0.'+i);
 const first=[0,1,2,3,4,5,6,7].map(attempt);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(pending.length,4);
 pending.forEach(resolve=>resolve('session'));
 assert.deepEqual((await Promise.all(first)).map(r=>r.status).sort(),[200,200,200,200,429,429,429,429]);
});
