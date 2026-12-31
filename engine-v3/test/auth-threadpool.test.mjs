import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {scryptSlots} from '../src/auth/http.mjs';

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8').replaceAll('\r','');
// Starts as many real password checks as auth allows, then asks for a file. UV_THREADPOOL_SIZE is read once per process.
const probe=`
import {stat} from 'node:fs/promises';
import {hashPassword,verifyPassword} from './src/auth/credentials.mjs';
const hash=await hashPassword('long-enough'),done=[];
const hashes=Array.from({length:${scryptSlots}},()=>verifyPassword('long-enough',hash).then(()=>done.push('hash')));
await Promise.all([...hashes,stat('package.json').then(()=>done.push('file'))]);
console.log(done[0]);
`;

test('a file read does not wait for password hashes in the engine image',()=>{
 const image=read('Dockerfile').split(/^FROM .*$/m).at(-1);
 const size=image.match(/^ENV UV_THREADPOOL_SIZE=(\d+)$/m)?.[1];
 assert.ok(size,'the engine image sets UV_THREADPOOL_SIZE');
 // Compose would silently override the image.
 for(const file of ['compose.yaml','compose.online.yaml'])assert.doesNotMatch(read(file),/UV_THREADPOOL_SIZE/,file);
 const run=spawnSync(process.execPath,['--input-type=module','-e',probe],{cwd:new URL('..',import.meta.url),env:{...process.env,UV_THREADPOOL_SIZE:size},encoding:'utf8',timeout:60000});
 assert.equal(run.status,0,run.stderr);
 assert.equal(run.stdout.trim(),'file');
});
