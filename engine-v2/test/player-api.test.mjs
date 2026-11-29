import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlayerApi} from '../src/client/player-api.mjs';
const id='11111111-1111-4111-8111-111111111111',token='a'.repeat(43);
test('player transport uses server session and submits only command inputs',async()=>{
 const calls=[],api=createPlayerApi({fetchImpl:async(url,opts)=>{calls.push([url,opts]);return {ok:true,json:async()=>url.endsWith('/login')?{token}:{}};}});
 await assert.rejects(api.profile(id),/unauthorized/);
 await api.login('test','password');await api.equip(id,id,'main','bron');await api.startTraining(id,'strength',2);await api.startSpirit(id,5);await api.logout();
 assert.deepEqual(JSON.parse(calls[1][1].body),{action:'equip',itemId:id,set:'main',slot:'bron'});
 assert.deepEqual(JSON.parse(calls[2][1].body),{attribute:'strength',hours:2});
 assert.deepEqual(JSON.parse(calls[3][1].body),{minutes:5});
 assert.equal(calls[1][1].headers.Authorization,'Bearer '+token);
 assert.equal(api.authenticated(),false);
});
test('expired authentication clears session',async()=>{
 const api=createPlayerApi({fetchImpl:async url=>url.endsWith('/login')?{ok:true,json:async()=>({token})}:{ok:false,status:401,json:async()=>({error:'unauthorized'})}});
 await api.login('test','password');await assert.rejects(api.characters(),/unauthorized/);assert.equal(api.authenticated(),false);
});
