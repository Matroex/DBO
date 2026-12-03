import test from 'node:test';
import assert from 'node:assert/strict';
import {authHandler} from '../src/auth/http.mjs';
import {AuthService} from '../src/auth/service.mjs';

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
