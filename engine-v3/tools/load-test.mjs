// Test obciążenia: wirtualni gracze stoją na mapie świata i odpytują grę jak przeglądarka
// (obecność co 1,5 s, ruch, mapa, gildia). Zakłada konta i postacie, więc działa WYŁĄCZNIE na lokalnej kopii.
// Użycie: node tools/load-test.mjs 25,50,100,200 45   (poziomy graczy, sekundy na poziom)
// Adres: DBO_LOAD_URL (domyślnie http://127.0.0.1:3010); kopia musi działać w trybie online z DBO_TRUST_PROXY=1.
import {execSync} from 'node:child_process';
const url=new URL(process.env.DBO_LOAD_URL||'http://127.0.0.1:3010');
// shortcut: zdalny adres jest odrzucany na stałe, bo test zakłada tysiące kont; poluzuj tylko dla własnego środowiska testowego.
if(!['127.0.0.1','localhost','[::1]'].includes(url.hostname))throw Error('Test zakłada konta: uruchom go tylko na lokalnej kopii gry.');
const B=url.origin+'/api/v1',levels=(process.argv[2]||'25,50,100').split(',').map(Number),seconds=+process.argv[3]||40,run=Date.now().toString(36);
const containers=process.env.DBO_LOAD_CONTAINERS||'';
if(!levels.length||levels.some(n=>!(n>0)))throw Error('Podaj poziomy, np. 25,50,100');
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),players=[];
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
  if(now-last.mp>2000){last.mp=now;call(c+'/world-position/move',{...o,m:'POST',b:{dx:n++%2?1:-1,dy:0},k:'ruch'});}
  if(now-last.ch>10000){last.ch=now;call(c,{...o,k:'postac'});}
  if(now-last.wm>20000){last.wm=now;call(c+'/world-map',{...o,k:'mapa'});}
  if(now-last.gp>30000){last.gp=now;call(c+'/guild/presence',{...o,m:'POST',b:{},k:'gildia'});}
  await sleep(1500+Math.random()*400);
 }
}
const q=(a,f)=>a.length?[...a].sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(a.length*f))]:0;
const usage=()=>{
 if(!containers)return 'pominięto (ustaw DBO_LOAD_CONTAINERS="nazwa-silnika nazwa-bazy")';
 if(!/^[\w. -]+$/.test(containers))return 'niepoprawne nazwy kontenerów';
 try{return execSync(`docker stats --no-stream --format "{{.Name}} {{.CPUPerc}} {{.MemUsage}}" ${containers}`).toString().trim().split('\n').join(' | ');}catch{return '?';}
};
for(const n of levels){
 for(let i=players.length;i<n;){
  const batch=[];
  for(;batch.length<3&&i<n;i++)batch.push(setup(i));
  players.push(...await Promise.all(batch));
 }
 stats={};
 const stop={v:false},tasks=players.slice(0,n).map(p=>play(p,stop)),t0=Date.now();
 await sleep(seconds*500);const cpu=usage();await sleep(seconds*500);
 stop.v=true;await Promise.all(tasks);
 const dt=(Date.now()-t0)/1000;let total=0,errs=0;
 const rows=Object.entries(stats).map(([k,x])=>{
  total+=x.lat.length;const e=Object.values(x.err).reduce((a,b)=>a+b,0);errs+=e;
  return `${k.padEnd(9)} n=${String(x.lat.length).padStart(5)} p50=${q(x.lat,.5).toFixed(0)}ms p95=${q(x.lat,.95).toFixed(0)}ms p99=${q(x.lat,.99).toFixed(0)}ms max=${Math.max(...x.lat).toFixed(0)}ms błędy=${e}${e?' '+JSON.stringify(x.err):''}`;
 });
 console.log(`\n=== ${n} graczy, ${seconds}s: ${(total/dt).toFixed(0)} zapytań/s, błędów ${errs} ===\nCPU/pamięć w trakcie: ${cpu}\n`+rows.join('\n'));
}
