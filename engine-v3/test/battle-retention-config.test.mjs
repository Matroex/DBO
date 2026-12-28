import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {battleRetentionDays} from '../src/db/battle-retention.mjs';

const read=days=>{const warnings=[];return [battleRetentionDays(days===undefined?{}:{DBO_BATTLE_RETENTION_DAYS:days},text=>warnings.push(text)),warnings.length];};

test('okres przechowywania: domyślnie 30 dni, off/0/false wyłącza, błędna wartość nigdy nie kasuje',()=>{
 for(const value of [undefined,''])assert.deepEqual(read(value),[30,0],String(value));
 assert.deepEqual(read('7'),[7,0]);
 assert.deepEqual(read(' 365 '),[365,0]);
 for(const value of ['off','OFF','Off',' off ','0','false','FALSE'])assert.deepEqual(read(value),[null,0],value);
 for(const value of ['-1','7d','1.5','999999','of','disabled','no',' '])assert.deepEqual(read(value),[null,1],value);
});

test('oba pliki Compose przekazują grze DBO_BATTLE_RETENTION_DAYS z .env',()=>{
 for(const file of ['compose.yaml','compose.online.yaml']){
  const text=readFileSync(new URL('../'+file,import.meta.url),'utf8').replaceAll('\r','');
  const engine=text.split(/^ {2}engine:\n/m)[1].split(/^ {2}\w[\w-]*:\n/m)[0];
  assert.match(engine,/^ {6}DBO_BATTLE_RETENTION_DAYS: \$\{DBO_BATTLE_RETENTION_DAYS:-\}$/m,file);
 }
 assert.match(readFileSync(new URL('../.env.example',import.meta.url),'utf8'),/^DBO_BATTLE_RETENTION_DAYS=\r?$/m);
});

const freePort=()=>new Promise(resolve=>{const s=createServer();s.listen(0,'127.0.0.1',()=>{const {port}=s.address();s.close(()=>resolve(port));});});
// Cały log procesu do chwili, gdy zacznie nasłuchiwać (albo padnie).
async function startupLog(value){
 const env={...process.env,PORT:String(await freePort()),DBO_BATTLE_RETENTION_DAYS:value};
 for(const key of ['DATABASE_URL','PGHOST','DBO_WORLD_RUNTIME','DBO_WORLD_LAB'])delete env[key];
 const child=spawn(process.execPath,['src/server.mjs'],{env,cwd:new URL('..',import.meta.url),stdio:['ignore','pipe','pipe']});
 let log='';
 try{
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('server did not start: '+log)),20000);
   const done=()=>{clearTimeout(timer);resolve();};
   for(const stream of [child.stdout,child.stderr])stream.on('data',data=>{log+=data;if(log.includes('listening on'))setTimeout(done,100);});
   child.on('exit',done);
  });
 }finally{child.kill();}
 return log;
}

test('uruchomiona gra czyta zmienną i mówi w logu, co zrobi z historią walk',async()=>{
 assert.match(await startupLog('OFF'),/Battle history cleanup: off/);
 assert.match(await startupLog('45'),/Battle history cleanup: after 45 days/);
 const broken=await startupLog('45d');
 assert.match(broken,/Invalid DBO_BATTLE_RETENTION_DAYS="45d"/);
 assert.match(broken,/Battle history cleanup: off/);
 assert.match(broken,/listening on/);
});
