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
const {loadGuildData,mergeGuildData,guildRoster,guildTabView}=await import(pathToFileURL(join(served,'guild-view.mjs')).href);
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
