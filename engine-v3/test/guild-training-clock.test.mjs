// [L41] Upływ czasu nie zmienia danych zakładki Trening, a licznik idzie czasem serwera, nie zegarem gracza.
import test from 'node:test';
import assert from 'node:assert/strict';
import {copyFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

globalThis.setInterval=()=>0;
globalThis.document={createElement:tag=>({tag,attributes:{},style:{},children:[],setAttribute(k,v){this.attributes[k]=v;},append(...c){this.children.push(...c);}})};
const served=mkdtempSync(join(tmpdir(),'guild-clock-'));
for(const file of ['public/guild-view.mjs','src/client/display-number.mjs'])copyFileSync(new URL('../'+file,import.meta.url),join(served,file.split('/').pop()));
const {loadGuildData,guildTabView}=await import(pathToFileURL(join(served,'guild-view.mjs')).href);
rmSync(served,{recursive:true,force:true});

const serverStart=Date.parse('2030-05-05T12:00:00Z'),endsAt=new Date(serverStart+90_000).toISOString();
const nodes=node=>typeof node==='string'?[]:[node,...node.children.flatMap(nodes)];

test('zakładka Trening: te same dane po upływie czasu i odliczanie niezależne od zegara gracza',async t=>{
 let mono=0;
 t.mock.method(performance,'now',()=>mono);
 t.mock.timers.enable({apis:['Date'],now:0}); // zegar gracza cofnięty o dziesięciolecia
 // Odpowiedź jak z serwera: czas do końca liczy on sam, w chwili zapytania.
 const api={
  guild:async()=>({guild:{id:'g'}}),guildMembers:async()=>({members:[]}),
  guildTraining:async()=>({serverTime:new Date(serverStart+mono).toISOString(),guild:{tag:null},supportPct:10,supportAllCost:1,
   trainings:[{jobId:'j',name:'Ktoś',attribute:'strength',reward:5,bonus:0,endsAt,supporters:[],canSupport:true}]})
 };
 const first=await loadGuildData(api,'c','training');
 mono=5000;
 assert.deepEqual(await loadGuildData(api,'c','training'),first);
 const cells=()=>guildTabView('training',first,'me',{}).flatMap(nodes).flatMap(n=>n.children);
 assert.ok(cells().includes('00:01:25'));
 t.mock.timers.setTime(Date.parse('2040-01-01'));
 mono=30_000;
 assert.ok(cells().includes('00:01:00'));
 mono=95_000;
 assert.ok(cells().includes('00:00:00'));
});
