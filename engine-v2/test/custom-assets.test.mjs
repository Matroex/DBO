import test from 'node:test';import assert from 'node:assert/strict';import {PNG} from 'pngjs';
import {sanitizeGamePng} from '../src/content/custom-assets.mjs';
test('game PNG upload is content-addressed, bounded and reencoded',()=>{
 const p=new PNG({width:3,height:2});p.data.fill(127);const input=PNG.sync.write(p);
 const a=sanitizeGamePng(input.toString('base64')),b=sanitizeGamePng(input.toString('base64'));
 assert.equal(a.sha256,b.sha256);assert.equal(a.width,3);assert.equal(a.height,2);assert.deepEqual(PNG.sync.read(a.bytes).data,p.data);
 assert.throws(()=>sanitizeGamePng('YWJj'),/invalid_asset/);
 const bad=Buffer.from(input);bad.writeUInt32BE(5000,16);assert.throws(()=>sanitizeGamePng(bad.toString('base64')),/invalid_asset/);
});
