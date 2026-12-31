import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {stripeSettings,verifySignature} from '../src/character/zeni-payments.mjs';
import {validateZeniRules,emptyZeniRules} from '../src/content/zeni-pack-rules.mjs';

test('stripe signature: only a fresh v1 made with our secret over the raw body passes',()=>{
 const secret='whsec_test',raw=Buffer.from('{"a": 1}'),now=1_800_000_000_000,t=now/1000;
 const sign=(time,key=secret,body=raw)=>createHmac('sha256',key).update(time+'.').update(body).digest('hex');
 assert.ok(verifySignature(raw,`t=${t},v1=${sign(t)}`,secret,now));
 assert.ok(verifySignature(raw,`t=${t},v1=${sign(t,'old')},v1=${sign(t)},v0=x`,secret,now),'secret rotation sends two v1');
 assert.equal(verifySignature(raw,`t=${t},v1=${sign(t,'other')}`,secret,now),false);
 assert.equal(verifySignature(Buffer.from('{"a":1}'),`t=${t},v1=${sign(t)}`,secret,now),false,'reserialised body');
 assert.equal(verifySignature(raw,`t=${t-301},v1=${sign(t-301)}`,secret,now),false,'old');
 assert.equal(verifySignature(raw,`t=${t+301},v1=${sign(t+301)}`,secret,now),false,'future');
 assert.equal(verifySignature(raw,`t=${t},v0=${sign(t)}`,secret,now),false);
 for(const header of [undefined,'','t=1,v1=zz',`v1=${sign(t)}`])assert.equal(verifySignature(raw,header,secret,now),false);
});

test('payments need both keys and a public address',()=>{
 const env={STRIPE_SECRET_KEY:'sk_test_x',STRIPE_WEBHOOK_SECRET:'whsec_x',DBO_PUBLIC_HOST:'gra.example'};
 assert.equal(stripeSettings(env).base,'https://gra.example');
 for(const name of Object.keys(env))assert.equal(stripeSettings({...env,[name]:''}),null,name);
});

test('a test key sells only to admins on a public server; live keys and local Docker sell to everyone',()=>{
 const adminOnly=(key,extra={DBO_PUBLIC_HOST:'gra.example'})=>stripeSettings({STRIPE_SECRET_KEY:key,STRIPE_WEBHOOK_SECRET:'whsec_x',...extra}).adminOnly;
 for(const key of ['sk_test_x','rk_test_x','something_else'])assert.equal(adminOnly(key),true,key);
 for(const key of ['sk_live_x','rk_live_x'])assert.equal(adminOnly(key),false,key);
 assert.equal(adminOnly('sk_test_x',{DBO_LOCAL_DOCKER:'1'}),false);
});

test('zeni pack rules: off by default; bad packs are refused',()=>{
 assert.equal(validateZeniRules(emptyZeniRules()).enabled,false);
 const pack={id:'a',zeni:75,price:1000};
 validateZeniRules({enabled:true,packs:[pack]});
 for(const packs of [[],[pack,pack],[{...pack,price:199}],[{...pack,zeni:0}],[{...pack,zeni:1.5}],[{...pack,extra:1}]])
  assert.throws(()=>validateZeniRules({enabled:true,packs}),/invalid_content_definition/);
});

test('both compose files pass the Stripe keys and the example keeps them empty',()=>{
 const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
 for(const name of ['STRIPE_SECRET_KEY','STRIPE_WEBHOOK_SECRET']){
  for(const file of ['compose.yaml','compose.online.yaml'])assert.ok(read(file).includes(name+': ${'+name+':-}'),file+' '+name);
  assert.match(read('.env.example'),new RegExp(`^${name}=\\r?$`,'m'));
 }
});
