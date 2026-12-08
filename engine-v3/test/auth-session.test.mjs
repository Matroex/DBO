import test from 'node:test';
import assert from 'node:assert/strict';
import {authHandler} from '../src/auth/http.mjs';
import {AuthService} from '../src/auth/service.mjs';
import {createMailer} from '../src/auth/mailer.mjs';

test('touch route extends a live session and rejects a dead one',async()=>{
 let alive=true;const sql=[];
 const service=new AuthService({query:async(text)=>{sql.push(text);return {rowCount:alive?1:0};}});
 const handler=authHandler(service),req={method:'POST',headers:{authorization:'Bearer '+'a'.repeat(43)},socket:{}};
 assert.equal((await handler(req,'/api/v1/auth/touch')).status,200);
 assert.match(sql[0],/20 minutes.*expires_at>now\(\)/);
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
