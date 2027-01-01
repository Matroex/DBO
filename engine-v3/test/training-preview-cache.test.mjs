// [L40] Podgląd nagrody treningu idzie do serwera raz, dopóki stan postaci nie mógł się zmienić.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlayerApi} from '../src/client/player-api.mjs';

const id='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
async function player(){
 const server={reward:100,previews:0,fail:false,clock:0,wall:0,hold:null,writeHold:null,validForMs:undefined};
 const api=createPlayerApi({now:()=>server.wall+server.clock,monotonic:()=>server.clock,fetchImpl:async url=>{
  if(url.endsWith('/auth/login'))return {ok:true,json:async()=>({token:'a'.repeat(43)})};
  if(url.endsWith('/training/preview')){
   server.previews++;
   if(server.fail)return {ok:false,status:500,json:async()=>({error:'internal_error'})};
   const reward=server.reward;await server.hold;
   return {ok:true,json:async()=>({preview:{reward,validForMs:server.validForMs}})};
  }
  if(url.endsWith('/equip'))await server.writeHold;
  return {ok:true,json:async()=>({})};
 }});
 await api.login('test','password');
 const reward=async(character=id,attribute='strength',hours=2)=>(await api.previewTraining(character,attribute,hours)).preview.reward;
 return {api,server,reward};
}

test('ten sam wybór nie pyta serwera drugi raz, inny pyta raz',async()=>{
 const {server,reward}=await player();
 await reward();await reward();assert.equal(server.previews,1);
 await reward(id,'speed');await reward(id,'strength',3);await reward(other);assert.equal(server.previews,4);
 await reward(id,'speed');await reward();assert.equal(server.previews,4);
});

for(const [name,change] of [
 ['założenie przedmiotu',api=>api.equip(id,id,'main','bron')],
 ['przełożenie energii Kuli KI',api=>api.orbTransfer(id,id,'mob')],
 ['pełne odświeżenie postaci (refresh)',api=>api.load(id).catch(()=>{})],
 ['odczyt rozliczający trening',api=>api.training(id)],
 ['odczyt rozliczający rozwój duchowy',api=>api.spirit(id)],
 ['odczyt walki (poziom i postęp Kuli)',api=>api.battle(id)],
])test('po zmianie stanu podgląd jest liczony od nowa: '+name,async()=>{
 const {api,server,reward}=await player();
 assert.equal(await reward(),100);
 server.reward=140;await change(api);
 assert.equal(await reward(),140);
});

test('podgląd zapytany w trakcie zapisu nie zostaje w pamięci po jego końcu',async()=>{
 const {api,server,reward}=await player();
 const write=api.equip(id,id,'main','bron'),during=reward();
 await write;await during;
 server.reward=140;
 assert.equal(await reward(),140);
});

test('po TTL i po błędzie pyta ponownie; odpytywanie w tle pamięci nie czyści',async()=>{
 const {api,server,reward}=await player();
 server.fail=true;await assert.rejects(reward(),/internal_error/);
 server.fail=false;await reward();assert.equal(server.previews,2);
 await api.combatStats(id);await api.chat(id,'global');await reward();assert.equal(server.previews,2);
 server.clock+=30_000;await reward();assert.equal(server.previews,3);
});

test('podgląd zapytany po starcie zapisu nie bierze wartości sprzed zapisu',async()=>{
 const {api,server,reward}=await player();
 assert.equal(await reward(),100);
 let finish;server.writeHold=new Promise(done=>{finish=done;});
 const write=api.equip(id,id,'main','bron');
 server.reward=140;
 assert.equal(await reward(),140);
 finish();await write;
});

test('ważność z serwera kończy pamięć przed TTL',async()=>{
 const {server,reward}=await player();
 server.validForMs=5_000;
 assert.equal(await reward(),100);
 server.reward=90;server.clock+=4_999;assert.equal(await reward(),100);
 server.clock+=1;assert.equal(await reward(),90);
});

test('cofnięty zegar gracza nie przedłuża pamięci, a uśpienie (stojący zegar monotoniczny) też nie',async()=>{
 const {server,reward}=await player();
 await reward();
 server.wall-=3_600_000;server.clock+=30_000;await reward();assert.equal(server.previews,2);
 server.wall+=30_000;await reward();assert.equal(server.previews,3);
});
