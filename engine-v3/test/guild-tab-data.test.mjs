// [M36] Odświeżenie gildii pobiera tylko dane otwartej karty, a każda karta dostaje wszystko, z czego rysuje.
import test from 'node:test';
import assert from 'node:assert/strict';
import {copyFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

// guild-view.mjs rysuje w przeglądarce: tu wystarczą zaczątki DOM i zegar, który nie trzyma procesu.
globalThis.setInterval=()=>0;
globalThis.document={createElement:tag=>({tag,style:{},children:[],setAttribute(){},append(...c){this.children.push(...c);},replaceWith(){}})};
// Serwer podaje oba moduły obok siebie, więc test też je tak układa.
const served=mkdtempSync(join(tmpdir(),'guild-view-'));
for(const file of ['public/guild-view.mjs','src/client/display-number.mjs'])copyFileSync(new URL('../'+file,import.meta.url),join(served,file.split('/').pop()));
const {loadGuildData,mergeGuildData,guildRoster,guildTabView,warEndRefresh}=await import(pathToFileURL(join(served,'guild-view.mjs')).href);
rmSync(served,{recursive:true,force:true});

const guild={id:'g1',leaderId:'me',permissions:[],capacity:10,tag:'ABC'};
const responses={
 guild:{guild,creationCosts:{}},guildMembers:{members:[{id:'me',name:'Ja',level:1,permissions:[],status:'online'}]},
 guildInvites:{invites:[],outgoing:[]},guildNotes:{notes:'',message:'',editable:true},guildActivity:{activity:[]},
 guildEconomy:{economy:{planet:null,planetCost:1,zeni:'0',coins:'0',exp:'0',personalZeni:'0',personalCoins:'0',personalExp:'0'}},
 guildWars:null,guildTeleport:null,guildHq:null,guildTraining:null
};
function fakeApi(overrides={}){
 const calls=[];
 const api=Object.fromEntries(Object.entries({...responses,...overrides}).map(([name,body])=>[name,async()=>{calls.push(name);return body;}]));
 return {api,calls};
}
const tabs={
 home:['guildActivity','guildNotes'],members:[],hq:['guildHq'],planet:['guildEconomy'],training:['guildTraining'],wars:['guildWars'],
 invites:['guildInvites'],deposit:['guildEconomy'],group:[],notes:['guildNotes'],economy:['guildTeleport'],settings:['guildNotes']
};
const text=nodes=>nodes.map(n=>typeof n==='string'?n:text(n.children??[])).join(' ');

for(const [tab,extra] of Object.entries(tabs))test('karta '+tab+' pobiera gildię, członków i tylko swoje dane, i ma z czego się narysować',async()=>{
 const {api,calls}=fakeApi();
 const data=await loadGuildData(api,'me',tab);
 assert.deepEqual(calls.sort(),['guild','guildMembers',...extra].sort());
 assert.doesNotMatch(text(guildTabView(tab,data,'me',{})),/Pobieranie/);
});

test('prośby o dołączenie rysują się jako wiersze, nie jako lista w liście',async()=>{
 const {api}=fakeApi({guild:{guild:{...guild,canRecruit:true},creationCosts:{}},guildInvites:{invites:[],outgoing:[],requests:[{name:'Nowy',level:3,character_id:'c1'}]}});
 const nodes=guildTabView('invites',await loadGuildData(api,'me','invites'),'me',{});
 assert.ok(nodes.every(node=>!Array.isArray(node)));
 assert.match(text(nodes),/Nowy.*poziom 3.*Przyjmij.*Odrzuć/);
});

test('bez gildii pobierane są tylko gildia i otrzymane zaproszenia',async()=>{
 const {api,calls}=fakeApi({guild:{guild:null,creationCosts:{gold:1}},guildInvites:{invites:[{guild_id:'g2'}]}});
 const data=await loadGuildData(api,'me','home');
 assert.deepEqual(calls,['guild','guildInvites']);
 assert.equal(data.invites.length,1);
});

test('karta bez pobranych danych pokazuje pobieranie, a po pobraniu dane zostają przy powrocie',async()=>{
 const {api}=fakeApi();
 const members=await loadGuildData(api,'me','members');
 assert.match(text(guildTabView('deposit',members,'me',{})),/Pobieranie/);
 const deposit=mergeGuildData(members,await loadGuildData(api,'me','deposit'));
 const back=mergeGuildData(deposit,await loadGuildData(api,'me','members'));
 assert.doesNotMatch(text(guildTabView('deposit',back,'me',{})),/Pobieranie/);
});

test('dane poprzedniej gildii nie przechodzą do następnej ani do widoku bez gildii',async()=>{
 const before=await loadGuildData(fakeApi().api,'me','deposit');
 const other=await loadGuildData(fakeApi({guild:{guild:{...guild,id:'g2'},creationCosts:{}}}).api,'me','members');
 assert.equal('economy' in mergeGuildData(before,other),false);
 assert.equal('economy' in mergeGuildData(before,{guild:null}),false);
});

test('zmianę składu lub uprawnień widać po liście członków, sam status jej nie udaje',()=>{
 const a={id:'a',permissions:['war','notes'],status:'online'},b={id:'b',permissions:[]};
 assert.equal(guildRoster([a,b]),guildRoster([b,{...a,status:'offline',permissions:['notes','war']}]));
 assert.notEqual(guildRoster([a,b]),guildRoster([a]));
 assert.notEqual(guildRoster([a,b]),guildRoster([a,{...b,permissions:['war']}]));
});

// [M39] Licznik wojny stoi na 00:00, dopóki serwer nie zamknie wojny; play.mjs co sekundę podaje czasy końca z ekranu.
const A=new Date(0).toISOString(),B=new Date(3000).toISOString();
function warClock(refresh){
 let time=0,calls=0;
 const tick=warEndRefresh(async()=>{calls++;await refresh?.();},undefined,()=>time);
 const at=async(seconds,list)=>{time=seconds*1000;await tick(list);return calls;};
 return {at,tick,calls:()=>calls};
}

test('koniec wojny odświeża raz, a ponawia dopiero po 10 s',async()=>{
 const {at}=warClock();
 assert.equal(await at(0,[]),0);
 for(let second=0;second<10;second++)assert.equal(await at(second,[A]),1);
 assert.equal(await at(10,[A]),2);
 assert.equal(await at(11,[A]),2);
});

test('trwająca wojna nie odświeża przed czasem końca',async()=>{
 const {at}=warClock();
 assert.equal(await at(2.5,[B]),0);
 assert.equal(await at(3,[B]),1);
});

test('koniec drugiej wojny nie czeka na odstęp pierwszej',async()=>{
 const {at}=warClock();
 await at(0,[A,B]);
 assert.equal(await at(3,[A,B]),2);
 assert.equal(await at(4,[A,B]),2);
});

test('wolna odpowiedź nie jest ponawiana, póki trwa, a po błędzie odświeżanie działa dalej',async()=>{
 let finish;
 const {at,tick,calls}=warClock(()=>new Promise((resolve,reject)=>{finish={resolve,reject};}));
 const slow=at(0,[A]);
 await tick([A,B]);
 await at(30,[A,B]);
 assert.equal(calls(),1);
 finish.reject(Error('sieć'));
 await assert.rejects(slow,/sieć/);
 const next=at(31,[A]);
 assert.equal(calls(),2);
 finish.resolve();await next;
});
