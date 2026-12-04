import test from 'node:test';
import assert from 'node:assert/strict';
import {crc32} from 'node:zlib';
import {PNG} from 'pngjs';
import {avatarHandler} from '../src/character/avatar-http.mjs';
import {sanitizeGamePng} from '../src/content/custom-assets.mjs';

const id='22222222-2222-4222-8222-222222222222',path='/api/v1/characters/'+id+'/avatar';
const png=(width,height=width)=>{const image=new PNG({width,height});image.data.fill(180);return PNG.sync.write(image);};
const request=(method,body,token='x'.repeat(43))=>({method,headers:{authorization:'Bearer '+token,'content-type':'application/json'},
 async *[Symbol.asyncIterator](){if(body!==undefined)yield Buffer.from(JSON.stringify(body));}});
const setup=(rowCount=1)=>{
 const calls=[];
 const handler=avatarHandler({authenticate:async token=>token.startsWith('x')?{id:'account'}:null},{query:async(sql,values)=>{calls.push({sql,values});return {rowCount};}});
 return {calls,handler};
};
const put=(handler,bytes)=>handler(request('PUT',{base64:bytes.toString('base64')}),path);

test('avatar 170×170 jest zapisywany tylko dla własnej postaci',async()=>{
 const {calls,handler}=setup(),result=await put(handler,png(170));
 assert.equal(result.status,200);assert.match(result.body.avatar,/^[a-f0-9]{64}$/);
 assert.deepEqual(calls[0].values.slice(0,2),[id,'account']);
 assert.match(calls[0].sql,/account_id=\$2/);
 assert.equal((await put(setup(0).handler,png(170))).status,404,'cudza postać');
 assert.equal((await handler(request('DELETE'),path)).body.avatar,null);
});

test('zły rozmiar, format, przeplot i brak logowania niczego nie zapisują',async()=>{
 const {calls,handler}=setup();
 for(const bytes of [png(169),png(170,171),png(340)])assert.deepEqual((await put(handler,bytes)).body,{error:'avatar_size'});
 const interlaced=Buffer.from(png(170));interlaced[28]=1;
 for(const bytes of [Buffer.from('to nie jest obrazek, tylko tekst w pliku'),interlaced,Buffer.alloc(400000)])
  assert.deepEqual((await put(handler,bytes)).body,{error:'invalid_avatar'});
 assert.equal((await handler(request('PUT',{base64:'aaaa'},'y'.repeat(43)),path)).status,401);
 assert.equal((await handler(request('POST',{}),path)).status,405);
 assert.equal(await handler(request('PUT',{}),'/api/v1/characters/'+id),null);
 assert.equal(calls.length,0);
});

test('drugi nagłówek IHDR nie omija limitu rozmiaru ani przeplotu',async()=>{
 const {calls,handler}=setup(),first=png(170);
 const interlaced=Buffer.from(png(170).subarray(8,33));interlaced[20]=1;interlaced.writeUInt32BE(crc32(interlaced.subarray(4,21)),21);
 // Układ: sygnatura i IHDR (33 bajty), potem wstawiony drugi IHDR, potem reszta pliku.
 for(const second of [png(600).subarray(8,33),interlaced]){
  const forged=Buffer.concat([first.subarray(0,33),second,first.subarray(33)]);
  assert.deepEqual((await put(handler,forged)).body,{error:'invalid_avatar'});
  assert.throws(()=>sanitizeGamePng(forged.toString('base64')),/invalid_asset/,'także grafiki GM');
 }
 assert.equal(calls.length,0);
});
