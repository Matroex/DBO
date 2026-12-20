import test from 'node:test';
import assert from 'node:assert/strict';

// Minimalny DOM dla panelu podróży: tylko to, czego dotyka travel-panel.mjs.
const element=()=>({textContent:'',dataset:{},disabled:false,classList:{toggle(){}},setAttribute(){},replaceChildren(){},append(){},querySelector:()=>element()});
const elements={};
globalThis.document={getElementById:id=>elements[id]??=element(),createElement:element,querySelectorAll:()=>[],hidden:false};
const {initTravelPanel}=await import('../public/travel-panel.mjs');
const {arrivalReloader}=await import('../public/arrival.mjs');
const flush=()=>new Promise(resolve=>setImmediate(resolve));

// Gra w miniaturze, jak w play.mjs: run() nic nie robi, gdy trwa inna akcja (busy).
function game(t,{failTravel=0}={}){
 const server={map:'a',travel:null,calls:{travel:0,world:0}};
 const maps=[{id:'a',name:'A',category:'miasta',seconds:5},{id:'b',name:'B',category:'miasta',seconds:5}];
 const travelView=()=>({unlocked:true,current:server.map,currentName:server.map,maps,travel:server.travel&&{...server.travel,remainingMs:Math.max(0,server.travel.at-Date.now())}});
 const settle=()=>{if(server.travel&&Date.now()>=server.travel.at){server.map=server.travel.mapId;server.travel=null;}};
 const api={
  async travel(){server.calls.travel++;if(server.travel&&Date.now()>=server.travel.at&&failTravel-->0)throw Error('world_publication_busy');settle();return travelView();},
  async startTravel(_,mapId){server.travel={mapId,name:mapId,at:Date.now()+5000};return travelView();},
  async worldSnapshot(){server.calls.world++;return {map:server.map};}
 };
 const g={busy:false,world:{map:'a'},version:0,server,api,failed:false,visible:[]};
 g.refresh=async()=>{const version=++g.version,next=await api.worldSnapshot();if(version===g.version)g.world=next;};
 g.run=async fn=>{if(g.busy)return;g.busy=true;try{await fn();}catch{}finally{g.busy=false;}};
 const arrival=arrivalReloader({busy:()=>g.busy,hidden:()=>document.hidden,onVisible:fn=>g.visible.push(fn),fail:()=>{g.failed=true;}});
 const reloadWorld=async()=>{let failure=null;await g.run(async()=>{try{await g.refresh();}catch(e){failure=e;throw e;}});if(failure)throw failure;};
 const panel=initTravelPanel({api,characterId:()=>'hero',onArrive:()=>arrival.start(async()=>{if(await panel.settle())await reloadWorld();})});
 panel.ensure();
 g.fly=async to=>{await api.startTravel('hero',to);panel.show();await flush();};
 t.mock.timers.enable({apis:['setTimeout','setInterval','Date']});
 return g;
}
const advance=async(t,ms,step=100)=>{for(let i=0;i<ms;i+=step){t.mock.timers.tick(step);await flush();}};

test('10 podróży tam i z powrotem: przy dotarciu trwa inna akcja, a świat i tak pokazuje mapę docelową',async t=>{
 const g=game(t);await flush();
 for(let i=0;i<10;i++){
  const to=i%2?'a':'b';
  await g.fly(to);
  await advance(t,4900);
  g.busy=true; // np. poller aktywności właśnie trwa
  await advance(t,600);
  assert.equal(g.world.map,i%2?'b':'a','w trakcie akcji świat jeszcze się nie przeładował');
  g.busy=false;
  await advance(t,200);
  assert.equal(g.world.map,to,'po podróży '+(i+1)+' świat pokazuje mapę docelową');
 }
 assert.equal(g.server.calls.world,10,'jedno przeładowanie świata na podróż');
});

test('nieudane zapytanie o dotarcie jest ponawiane po 2, 4 i 8 s, bez serii zapytań',async t=>{
 const g=game(t,{failTravel:3});await flush();
 const before=g.server.calls.travel;
 await g.fly('b');
 await advance(t,5100);
 assert.equal(g.server.calls.travel-before,2,'panel.show + pierwsza próba');
 await advance(t,1800);assert.equal(g.server.calls.travel-before,2,'przed upływem 2 s nie ma ponowienia');
 await advance(t,300);assert.equal(g.server.calls.travel-before,3);
 await advance(t,4000);assert.equal(g.server.calls.travel-before,4);
 assert.equal(g.world.map,'a');
 await advance(t,8000);assert.equal(g.server.calls.travel-before,5);
 assert.equal(g.world.map,'b');
 await advance(t,60000);assert.equal(g.server.calls.travel-before,5,'po sukcesie koniec ponowień');
});

test('po 2 minutach bez sukcesu gra pokazuje komunikat i przestaje ponawiać',async t=>{
 const g=game(t,{failTravel:1e9});await flush();
 await g.fly('b');
 await advance(t,5000+120000,500);
 assert.equal(g.failed,true);
 const calls=g.server.calls.travel;
 assert.ok(calls<=14,'odstępy 2, 4, 8, potem co 15 s: '+calls);
 await advance(t,60000,1000);
 assert.equal(g.server.calls.travel,calls,'po poddaniu się nie ma zapytań');
});

test('w karcie w tle ponowienia czekają na powrót do karty',async t=>{
 const g=game(t);await flush();
 await g.fly('b');
 document.hidden=true;t.after(()=>{document.hidden=false;});
 await advance(t,30000);
 assert.equal(g.world.map,'a');
 const calls=g.server.calls.travel;
 document.hidden=false;for(const fn of g.visible)fn();
 await advance(t,200);
 assert.equal(g.server.calls.travel,calls+1);
 assert.equal(g.world.map,'b');
});

test('spóźniona odpowiedź świata wysłana przed dotarciem nie nadpisuje mapy docelowej',async t=>{
 const g=game(t);await flush();
 let release;const slow=g.api.worldSnapshot;
 g.api.worldSnapshot=()=>new Promise(resolve=>{release=()=>resolve({map:'a'});}); // odczyt sprzed dotarcia
 void g.refresh();
 g.api.worldSnapshot=slow;
 await g.fly('b');
 await advance(t,5200);
 assert.equal(g.world.map,'b');
 release();await flush();
 assert.equal(g.world.map,'b','stara odpowiedź jest ignorowana');
});
