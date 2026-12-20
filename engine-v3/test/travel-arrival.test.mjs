import test from 'node:test';
import assert from 'node:assert/strict';

// Minimalny DOM dla panelu podróży: tylko to, czego dotyka travel-panel.mjs.
const element=()=>({textContent:'',dataset:{},disabled:false,classList:{toggle(){}},setAttribute(){},replaceChildren(){},append(){},querySelector:()=>element()});
const elements={};
globalThis.document={getElementById:id=>elements[id]??=element(),createElement:element,querySelectorAll:()=>[],hidden:false};
const {initTravelPanel}=await import('../public/travel-panel.mjs');
const {arrivalReloader,travelArrival,hqArrival}=await import('../public/arrival.mjs');
const flush=()=>new Promise(resolve=>setImmediate(resolve));

// Gra w miniaturze. run() i refresh() mają semantykę z play.mjs: run nic nie robi, gdy trwa inna akcja (busy),
// błędy połyka; refresh ignoruje odpowiedź, jeśli w międzyczasie ruszyło nowsze odświeżenie (viewVersion).
// Okablowanie dotarcia (arrivalReloader + travelArrival/hqArrival + panel) jest tym samym kodem co w play.mjs.
function game(t,{failTravel=0,oldWiring=false}={}){
 const server={map:'a',travel:null,hq:null,calls:{travel:0,world:0,hq:0}};
 const maps=[{id:'a',name:'A',category:'miasta',seconds:5},{id:'b',name:'B',category:'miasta',seconds:5}];
 const travelView=()=>({unlocked:true,current:server.map,currentName:server.map,maps,travel:server.travel&&{...server.travel,remainingMs:Math.max(0,server.travel.at-Date.now())}});
 const landed=flight=>{if(flight&&Date.now()>=flight.at){server.map=flight.mapId;return true;}return false;};
 const g={busy:false,world:{map:'a'},version:0,server,failed:false,visible:[],hero:'hero',onTravel:null};
 const api={
  async travel(){server.calls.travel++;g.onTravel?.();if(server.travel&&Date.now()>=server.travel.at&&failTravel-->0)throw Error('world_publication_busy');if(landed(server.travel))server.travel=null;return travelView();},
  async startTravel(_,mapId){server.travel={mapId,name:mapId,at:Date.now()+5000};return travelView();},
  async guildHq(){server.calls.hq++;if(landed(server.hq))server.hq=null;return {};},
  async worldSnapshot(){server.calls.world++;return {map:server.map};}
 };
 g.api=api;
 g.refresh=async()=>{const version=++g.version,next=await api.worldSnapshot();if(version===g.version)g.world=next;};
 g.run=async fn=>{if(g.busy)return;g.busy=true;try{await fn();}catch{}finally{g.busy=false;}};
 const arrival=arrivalReloader({run:fn=>g.run(fn),characterId:()=>g.hero,hidden:()=>document.hidden,onVisible:fn=>g.visible.push(fn),fail:()=>{g.failed=true;}});
 // oldWiring: dokładnie to, co było w play.mjs przed poprawką (jedno run(refresh), bez ponowień).
 const onArrive=oldWiring?settled=>void g.run(async()=>{if(settled||await panel.settle())await g.refresh();}):travelArrival(arrival,{settle:()=>panel.settle(),refresh:()=>g.refresh()});
 const panel=initTravelPanel({api,characterId:()=>g.hero,onArrive});
 panel.ensure();
 g.panel=panel;
 g.fly=async to=>{await api.startTravel('hero',to);panel.show();await flush();};
 g.hqFly=()=>{server.hq={mapId:'kwatera',at:Date.now()+10000};g.landedCalls=0;setTimeout(hqArrival(arrival,{guildHq:api.guildHq,landed:()=>{g.landedCalls++;},refresh:()=>g.refresh()}),10500);};
 // Inna akcja gracza (poller aktywności, klik) trwająca ms milisekund.
 g.action=ms=>g.run(()=>new Promise(resolve=>setTimeout(resolve,ms)));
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
  void g.action(600); // np. poller aktywności właśnie trwa
  await advance(t,500);
  assert.equal(g.world.map,i%2?'b':'a','w trakcie akcji świat jeszcze się nie przeładował');
  await advance(t,400);
  assert.equal(g.world.map,to,'po podróży '+(i+1)+' świat pokazuje mapę docelową');
 }
 assert.equal(g.server.calls.world,10,'jedno przeładowanie świata na podróż');
});

test('kontrola: stare okablowanie onArrive: run(refresh) w tej samej sytuacji zostawia mapę startową',async t=>{
 const g=game(t,{oldWiring:true});await flush();
 await g.fly('b');
 await advance(t,4900);
 void g.action(600);
 await advance(t,2000);
 assert.equal(g.world.map,'a','błąd z taska: dotarcie przepadło, bo trwała inna akcja');
});

test('wyścig: inna akcja rusza w trakcie zapytania o dotarcie, a świat i tak pokazuje mapę docelową',async t=>{
 const g=game(t);await flush();
 await g.fly('b');
 let tried=0;
 g.onTravel=()=>{if(Date.now()>=5000){tried++;void g.action(300);}}; // akcja startuje, gdy GET /travel jest w drodze
 await advance(t,6000);
 assert.ok(tried>=1);
 assert.equal(g.world.map,'b');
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

test('w karcie w tle ponowienia czekają na powrót, a czas w tle nie liczy się do 2 minut',async t=>{
 const g=game(t,{failTravel:2});await flush();
 await g.fly('b');
 document.hidden=true;t.after(()=>{document.hidden=false;});
 await advance(t,300000,1000);
 assert.equal(g.world.map,'a');
 const calls=g.server.calls.travel;
 document.hidden=false;for(const fn of g.visible)fn();
 await advance(t,200);
 assert.equal(g.server.calls.travel,calls+1,'po powrocie jedna próba');
 assert.equal(g.failed,false,'5 minut w tle nie kończy ponowień po jednej nieudanej próbie');
 await advance(t,7000);
 assert.equal(g.world.map,'b');
});

test('zmiana postaci zatrzymuje ponowienia',async t=>{
 const g=game(t,{failTravel:1e9});await flush();
 await g.fly('b');
 await advance(t,5200);
 const calls=g.server.calls.travel;
 g.hero='inna';
 await advance(t,60000,1000);
 assert.equal(g.server.calls.travel,calls);
 assert.equal(g.failed,false);
});

test('gdy panel już rozliczył lot, dotarcie nie wysyła drugiego GET /travel',async t=>{
 const g=game(t);await flush();
 await g.fly('b');
 g.hero='inna';await advance(t,6000);g.hero='hero'; // odliczanie nie zadziałało (np. inna postać przez chwilę)
 const calls=g.server.calls.travel;
 g.panel.show();await advance(t,200);
 assert.equal(g.server.calls.travel,calls+1,'tylko zapytanie panelu');
 assert.equal(g.world.map,'b');
});

test('lot do kwatery: przy dotarciu trwa inna akcja, a świat i tak się przeładowuje',async t=>{
 const g=game(t);await flush();
 g.hqFly();
 await advance(t,10400);
 void g.action(800);
 await advance(t,500);
 assert.equal(g.server.calls.hq,0,'czeka na koniec akcji, bez zapytań');
 await advance(t,800);
 assert.equal(g.server.calls.hq,1);
 assert.equal(g.world.map,'kwatera');
 assert.equal(g.landedCalls,1);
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
