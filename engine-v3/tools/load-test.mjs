// Test obciążenia: wirtualni gracze stoją na mapie świata i odpytują grę jak przeglądarka
// (obecność co 1,5 s, ruch, mapa, gildia). Zakłada konta i postacie, więc działa WYŁĄCZNIE na lokalnej kopii.
// Użycie: node tools/load-test.mjs 25,50,100,200 45   (poziomy graczy, sekundy na poziom)
// Adres: DBO_LOAD_URL (domyślnie http://127.0.0.1:3010); kopia musi działać w trybie online z DBO_TRUST_PROXY=1.
import {execFile,execFileSync} from 'node:child_process';
import {promisify} from 'node:util';
import {followUpReads,workerSummary} from './load-test-fight.mjs';
const run_=promisify(execFile);
const url=new URL(process.env.DBO_LOAD_URL||'http://127.0.0.1:3010');
// shortcut: zdalny adres jest odrzucany na stałe, bo test zakłada tysiące kont; poluzuj tylko dla własnego środowiska testowego.
if(!['127.0.0.1','localhost','[::1]'].includes(url.hostname))throw Error('Test zakłada konta: uruchom go tylko na lokalnej kopii gry.');
const B=url.origin+'/api/v1',levels=(process.argv[2]||'25,50,100').split(',').map(Number),seconds=+process.argv[3]||40,run=Date.now().toString(36);
const containers=process.env.DBO_LOAD_CONTAINERS||'';
if(!levels.length||levels.some(n=>!(n>0)))throw Error('Podaj poziomy, np. 25,50,100');
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),players=[];
// Walki: DBO_LOAD_FIGHT=forest:mob:0 (wtedy poziomy to liczba walczących), DBO_LOAD_DB=kontener bazy kopii.
// Część (DBO_LOAD_IDLE, domyślnie 0.2) nie odpytuje walki, więc liczy ją worker.
const fight=process.env.DBO_LOAD_FIGHT||'',db=process.env.DBO_LOAD_DB||'',idleShare=Number(process.env.DBO_LOAD_IDLE??.2),warmup=+process.env.DBO_LOAD_WARMUP||(fight?30:0);
if(fight&&(!/^[a-z0-9_-]+:mob:[0-9]+$/.test(fight)||!/^[\w.-]+$/.test(db)))throw Error('Walki wymagają DBO_LOAD_FIGHT=<mapa>:mob:<n> i DBO_LOAD_DB=<kontener bazy>');
const idle=i=>Math.floor((i+1)*idleShare)>Math.floor(i*idleShare);
const sqlList=ids=>ids.map(id=>{if(!/^[0-9a-f-]{36}$/.test(id))throw Error('id '+id);return `'${id}'`;}).join(',');
const psql=input=>execFileSync('docker',['exec','-i',db,'psql','-v','ON_ERROR_STOP=1','-U','dboidle','-d','dboidle','-q','-At'],{input,encoding:'utf8'}).trim();
function abandonedBattles(ids){
 if(!ids.length)return {version:0,lagMs:0};
 const [version,lagMs]=psql(`SELECT COALESCE(sum(version),0),COALESCE(max(extract(epoch from now())*1000-(state->>'processedThrough')::numeric) FILTER (WHERE status='running'),0) FROM active_world_battles WHERE character_id IN (${sqlList(ids)});`).split('|').map(Number);
 return {version,lagMs};
}
// Stawia postacie przy namiocie mobów i daje im statystyki, z którymi zabijają co kilka sekund (inaczej
// rozliczenie nie liczy EXP ani łupu) i nie giną w krótkim oknie pomiaru. Tylko lokalna kopia.
function placeForFight(ids){
 const map=fight.split(':')[0],list=sqlList(ids);
 psql(`
  UPDATE character_stats SET value=CASE stat_id WHEN 'endurance' THEN 20000 WHEN 'strength' THEN 400 WHEN 'speed' THEN 2000 ELSE value END WHERE character_id IN (${list});
  UPDATE character_world_location l SET map_id='${map}',encounter_zone='mob',position_at=now(),
   position_x=(m->'mobs'->>'x')::float,position_y=(m->'mobs'->>'y')::float
  FROM world_editor_publication_head h JOIN world_editor_publications p ON p.id=h.publication_id JOIN world_editor_revisions r ON r.id=p.revision_id,
   jsonb_array_elements(r.snapshot->'maps') m WHERE m->>'id'='${map}' AND l.character_id IN (${list});`);
}
async function startFight(p){
 const r=await call('/characters/'+p.id+'/world-battle/start',{m:'POST',t:p.t,ip:p.ip,b:{encounterId:fight}});
 if(!r.j?.battle?.id)throw Error('start '+r.s+' '+JSON.stringify(r.j));
 p.battle=r.j.battle.id;
 p.seen={battle:r.j.battle,level:p.seen?.level??1,full:Date.now(),inventory:Date.now(),orbStale:false};
}
// Jak przeglądarka: następne rozliczenie najwcześniej 1 s po poprzednim, nigdy dwa naraz; dociągane po nim odczyty wstrzymują następne.
async function settle(p,stop){
 const o={t:p.t,ip:p.ip,m:'POST'},path='/characters/'+p.id+'/world-battle/';
 await sleep(Math.random()*1000);
 while(!stop.v){
  const t0=Date.now();
  const r=await call(path+'settle',{...o,b:{battleId:p.battle},k:'walka'});
  if(r.j?.battle?.status==='running'){
   const next=followUpReads(p.seen,r.j.battle,Date.now());p.seen=next.seen;
   await Promise.all(next.paths.map(x=>call('/characters/'+p.id+x,{t:p.t,ip:p.ip,k:'po-walce'})));
  }
  if(r.j?.battle?.status==='finished'&&!stop.v){rec('koniec',0,200);await call(path+'claim',{...o,b:{battleId:p.battle}});await startFight(p).catch(()=>rec('koniec',0,'start'));}
  await sleep(Math.max(0,1000-(Date.now()-t0)));
 }
}
let stats={};
const rec=(k,ms,s)=>{const x=stats[k]??={lat:[],err:{}};x.lat.push(ms);if(s!==200&&s!==201)x.err[s]=(x.err[s]||0)+1;};
async function call(p,{m='GET',b,t,ip,k}={}){
 const t0=performance.now();let s=0,j=null;
 try{
  const r=await fetch(B+p,{method:m,headers:{'X-Real-IP':ip,...(t?{Authorization:'Bearer '+t}:{}),...(b?{'Content-Type':'application/json'}:{})},body:b?JSON.stringify(b):undefined,signal:AbortSignal.timeout(20000)});
  s=r.status;j=await r.json().catch(()=>null);
 }catch{s='timeout';}
 if(k)rec(k,performance.now()-t0,s);
 return {s,j};
}
// Każdy gracz ma własny adres (X-Real-IP), żeby nie trafić na limit prób z jednego adresu.
async function setup(i){
 const ip='10.'+(20+Math.floor(i/250))+'.'+(i%250)+'.7',login=`lt_${run}_${i}`,password='obciazenie-test-123';
 // Serwer liczy naraz 4 skróty haseł; przy 429 czekamy i ponawiamy.
 const retry=async f=>{for(let n=0;n<40;n++){const x=await f();if(x.s!==429)return x;await sleep(2000);}throw Error('rate-limited');};
 const reg=await retry(()=>call('/auth/register',{m:'POST',ip,b:{login,password,acceptTerms:true}}));
 if(reg.s!==201)throw Error('register '+reg.s);
 const l=await retry(()=>call('/auth/login',{m:'POST',ip,b:{login,password,game:true}}));
 if(!l.j?.token)throw Error('login '+l.s);
 const c=await call('/characters',{m:'POST',t:l.j.token,ip,b:{name:`Lt${run}${i}`.slice(0,20),raceId:'saiyan',childCode:''}});
 if(!c.j?.id)throw Error('create '+c.s);
 return {ip,t:l.j.token,id:c.j.id};
}
async function play(p,stop){
 let n=0;const last={mp:0,wm:0,gp:0,ch:0};
 await sleep(Math.random()*1500);
 while(!stop.v){
  const now=Date.now(),c='/characters/'+p.id,o={t:p.t,ip:p.ip};
  call(c+'/world-presence',{...o,m:'POST',b:{},k:'obecnosc'});
  // Walczący stoi w miejscu.
  if(!fight&&now-last.mp>2000){last.mp=now;call(c+'/world-position/move',{...o,m:'POST',b:{dx:n++%2?1:-1,dy:0},k:'ruch'});}
  if(now-last.ch>10000){last.ch=now;call(c,{...o,k:'postac'});}
  if(now-last.wm>20000){last.wm=now;call(c+'/world-map',{...o,k:'mapa'});}
  if(now-last.gp>30000){last.gp=now;call(c+'/guild/presence',{...o,m:'POST',b:{},k:'gildia'});}
  await sleep(1500+Math.random()*400);
 }
}
const q=(a,f)=>a.length?[...a].sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(a.length*f))]:0;
// Średnie CPU z kilku próbek w trakcie pomiaru; execFile, żeby próbka nie wstrzymywała generatora ruchu.
async function usage(stop){
 if(!containers)return 'pominięto (ustaw DBO_LOAD_CONTAINERS="nazwa-silnika nazwa-bazy")';
 if(!/^[\w. -]+$/.test(containers))return 'niepoprawne nazwy kontenerów';
 const seen={};
 while(!stop.v){
  try{
   const {stdout}=await run_('docker',['stats','--no-stream','--format','{{.Name}} {{.CPUPerc}} {{.MemUsage}}',...containers.split(' ').filter(Boolean)]);
   for(const line of stdout.trim().split('\n')){const [name,cpu,...mem]=line.split(' ');(seen[name]??={cpu:[],mem:''}).cpu.push(parseFloat(cpu));seen[name].mem=mem.join(' ');}
  }catch{return '?';}
  await sleep(3000);
 }
 return Object.entries(seen).map(([name,x])=>`${name} CPU śr. ${(x.cpu.reduce((a,b)=>a+b,0)/x.cpu.length).toFixed(0)}% maks. ${Math.max(...x.cpu).toFixed(0)}% (${x.cpu.length} próbek) ${x.mem}`).join(' | ');
}
for(const n of levels){
 for(let i=players.length;i<n;){
  const batch=[];
  for(;batch.length<3&&i<n;i++)batch.push(setup(i));
  const made=await Promise.all(batch);
  if(fight){placeForFight(made.map(p=>p.id));await Promise.all(made.map(startFight));}
  players.push(...made);
 }
 const stop={v:false},tasks=players.slice(0,n).flatMap((p,j)=>fight&&idle(j)?[]:fight?[play(p,stop),settle(p,stop)]:[play(p,stop)]);
 await sleep(warmup*1000);
 const abandoned=fight?players.slice(0,n).filter((p,j)=>idle(j)).map(p=>p.id):[],workerBefore=fight&&abandonedBattles(abandoned);stats={};
 const t0=Date.now();
 const sampled={v:false},sampling=usage(sampled);
 await sleep(seconds*1000);
 sampled.v=true;
 // Wyniki tylko z okna pomiaru: odpowiedzi, które przyjdą później, już się nie liczą.
 const measured=stats,dt=(Date.now()-t0)/1000;stats={};
 const worker=fight?'\n'+workerSummary(abandoned.length,workerBefore,abandonedBattles(abandoned),dt):'';
 stop.v=true;await Promise.all(tasks);const cpu=await sampling;let total=0,errs=0;
 const rows=Object.entries(measured).map(([k,x])=>{
  total+=x.lat.length;const e=Object.values(x.err).reduce((a,b)=>a+b,0);errs+=e;
  return `${k.padEnd(9)} n=${String(x.lat.length).padStart(5)} p50=${q(x.lat,.5).toFixed(0)}ms p95=${q(x.lat,.95).toFixed(0)}ms p99=${q(x.lat,.99).toFixed(0)}ms max=${Math.max(...x.lat).toFixed(0)}ms błędy=${e}${e?' '+JSON.stringify(x.err):''}`;
 });
 console.log(`\n=== ${n} graczy, ${seconds}s: ${(total/dt).toFixed(0)} zapytań/s, błędów ${errs} ===\nCPU/pamięć w trakcie: ${cpu}${worker}\n`+rows.join('\n'));
}
