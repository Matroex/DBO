// [M38] Odpytywanie paneli gildii: nic w ukrytej karcie i nigdy dwa żądania naraz.
import test from 'node:test';
import assert from 'node:assert/strict';
import {copyFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const listeners=[];
globalThis.document={hidden:false,addEventListener:(name,fn)=>{if(name==='visibilitychange')listeners.push(fn);},querySelectorAll:()=>[]};
const realInterval=globalThis.setInterval;
globalThis.setInterval=()=>0; // zegar z samego modułu nie może trzymać procesu
// Serwer podaje oba moduły obok siebie, więc test też je tak układa.
const served=mkdtempSync(join(tmpdir(),'guild-poll-'));
for(const file of ['public/guild-view.mjs','src/client/display-number.mjs'])copyFileSync(new URL('../'+file,import.meta.url),join(served,file.split('/').pop()));
const {pollWhileVisible}=await import(pathToFileURL(join(served,'guild-view.mjs')).href);
rmSync(served,{recursive:true,force:true});
globalThis.setInterval=realInterval;

const flush=()=>new Promise(resolve=>setImmediate(resolve));
function setHidden(value){document.hidden=value;for(const fn of listeners)fn();}
function start(t){
 t.mock.timers.enable({apis:['setInterval']});
 listeners.length=0;document.hidden=false;
 const calls=[];
 pollWhileVisible(()=>new Promise(resolve=>calls.push({resolve})),10000);
 const pass=async ms=>{t.mock.timers.tick(ms);await flush();};
 return {calls,pass};
}

test('w widocznej karcie odpytuje raz na interwał',async t=>{
 const {calls,pass}=start(t);
 await pass(9999);assert.equal(calls.length,0);
 await pass(1);assert.equal(calls.length,1);
 calls[0].resolve();await flush();
 await pass(10000);assert.equal(calls.length,2);
});

test('w ukrytej karcie milczy, a po powrocie odpytuje od razu',async t=>{
 const {calls,pass}=start(t);
 setHidden(true);
 await pass(10000);await pass(10000);assert.equal(calls.length,0);
 setHidden(false);await flush();
 assert.equal(calls.length,1);
});

test('póki żądanie trwa, nie wysyła następnego; po odpowiedzi odpytuje dalej',async t=>{
 const {calls,pass}=start(t);
 await pass(10000);await pass(10000);setHidden(false);await flush();
 assert.equal(calls.length,1);
 calls[0].resolve();await flush();
 await pass(10000);assert.equal(calls.length,2);
});
