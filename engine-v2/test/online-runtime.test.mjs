import test from 'node:test';import assert from 'node:assert/strict';
import {readRuntimeOptions,requestClientIp} from '../src/online-runtime.mjs';
test('explicit online mode isolates lab and rejects unprotected bindings',()=>{
 assert.throws(()=>readRuntimeOptions({DBO_BIND_HOST:'0.0.0.0',DBO_WORLD_RUNTIME:'online'}),/isolated/);
 assert.throws(()=>readRuntimeOptions({DBO_WORLD_RUNTIME:'online',DBO_WORLD_LAB:'1'}),/isolated/);
 assert.throws(()=>readRuntimeOptions({DBO_BIND_HOST:'0.0.0.0'}),/private/);
 const config=readRuntimeOptions({DBO_BIND_HOST:'0.0.0.0',DBO_WORLD_RUNTIME:'online',DBO_TRUST_PROXY:'1',DBO_ADMIN_EDITORS:'1'});
 assert.equal(config.online,true);assert.equal(config.worldLab,false);assert.equal(config.adminEditors,true);
});
test('proxy address is used only in configured trusted topology',()=>{
 const req={headers:{'x-real-ip':'203.0.113.10'},socket:{remoteAddress:'127.0.0.1'}};
 assert.equal(requestClientIp(req), '127.0.0.1');assert.equal(requestClientIp(req,true),'203.0.113.10');
 req.headers['x-real-ip']='203.0.113.10, 127.0.0.1';assert.equal(requestClientIp(req,true),'127.0.0.1');
});
