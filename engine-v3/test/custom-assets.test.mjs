import test from 'node:test';import assert from 'node:assert/strict';import {PNG} from 'pngjs';
import {customAssetReader,sanitizeGamePng} from '../src/content/custom-assets.mjs';
import {makeServer} from '../src/server.mjs';
test('game PNG upload is content-addressed, bounded and reencoded',()=>{
 const p=new PNG({width:3,height:2});p.data.fill(127);const input=PNG.sync.write(p);
 const a=sanitizeGamePng(input.toString('base64')),b=sanitizeGamePng(input.toString('base64'));
 assert.equal(a.sha256,b.sha256);assert.equal(a.width,3);assert.equal(a.height,2);assert.deepEqual(PNG.sync.read(a.bytes).data,p.data);
 assert.throws(()=>sanitizeGamePng('YWJj'),/invalid_asset/);
 const bad=Buffer.from(input);bad.writeUInt32BE(5000,16);assert.throws(()=>sanitizeGamePng(bad.toString('base64')),/invalid_asset/);
});

// Baza zastępcza: liczy odczyty grafik i oddaje bajty spod sumy kontrolnej.
const assetPool=(files,fail={times:0})=>{
 const pool={reads:[],async query(_sql,[sha]){
  pool.reads.push(sha);await new Promise(resolve=>setImmediate(resolve));
  if(fail.times-->0)throw Error('db down');
  return {rows:files.has(sha)?[{bytes:files.get(sha)}]:[]};
 }};
 return pool;
};
const [a,b,c]=['a','b','c'].map(letter=>letter.repeat(64));

test('custom asset route reads the database once for parallel and repeated requests',async t=>{
 const pool=assetPool(new Map([[a,Buffer.from('png-bytes')]]));
 const server=makeServer({pool});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>{server.closeAllConnections();server.close();});
 const get=async prefix=>{
  const r=await fetch('http://127.0.0.1:'+server.address().port+prefix+a+'.png');
  return {status:r.status,type:r.headers.get('content-type'),cache:r.headers.get('cache-control'),sniff:r.headers.get('x-content-type-options'),body:await r.text()};
 };
 const expected={status:200,type:'image/png',cache:'public, max-age=31536000, immutable',sniff:'nosniff',body:'png-bytes'};
 for(const r of await Promise.all([get('/engine-art/custom/'),get('/world-editor-art/custom/'),get('/engine-art/custom/')]))assert.deepEqual(r,expected);
 assert.deepEqual(await get('/engine-art/custom/'),expected);
 assert.equal(pool.reads.length,1);
});

test('custom asset memory drops the least recently used bytes over the limit',async()=>{
 const pool=assetPool(new Map([a,b,c].map(sha=>[sha,Buffer.alloc(4,sha[0])]))),read=customAssetReader(pool,8);
 await read(a);await read(b);await read(a);await read(c);
 pool.reads.length=0;
 assert.deepEqual(await read(a),Buffer.alloc(4,'a'));assert.deepEqual(await read(c),Buffer.alloc(4,'c'));
 assert.deepEqual(pool.reads,[]);
 assert.deepEqual(await read(b),Buffer.alloc(4,'b'));assert.deepEqual(pool.reads,[b]);
});

test('custom asset larger than the limit, missing or failed is read again',async()=>{
 const files=new Map([[a,Buffer.alloc(9)]]),fail={times:0},pool=assetPool(files,fail),read=customAssetReader(pool,8);
 await read(a);assert.equal((await read(a)).length,9);
 assert.equal(await read(b),null);files.set(b,Buffer.from('new'));assert.equal(String(await read(b)),'new');
 files.set(c,Buffer.from('ok'));fail.times=1;
 await assert.rejects(read(c),/db down/);assert.equal(String(await read(c)),'ok');
 assert.deepEqual(pool.reads,[a,a,b,b,c,c]);
});
