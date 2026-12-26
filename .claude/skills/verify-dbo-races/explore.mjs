// Przegląda przeploty zapytań SQL równoległych operacji na prawdziwym PostgreSQL.
// Krok = jedno wywołanie client.query(). DFS z powtarzaniem od zera i limitem wywłaszczeń (jak CHESS).
import {setTimeout as sleep} from 'node:timers/promises';

// pool.connect() i pool.query() produktu, ale każde zapytanie czeka, aż planista je wypuści.
function gatedPool(pool,op,clients){
 const gate=run=>new Promise((resolve,reject)=>{
  op.state='waiting';
  op.release=()=>{op.state='running';run().then(resolve,reject);};
 });
 const wrap=client=>({
  query:(sql,params)=>{op.log.push(String(sql));return gate(()=>client.query(sql,params));},
  release:()=>{}
 });
 const connect=async()=>{
  const client=await pool.connect();clients.push(client);
  op.pids.push((await client.query('SELECT pg_backend_pid() pid')).rows[0].pid);
  return wrap(client);
 };
 return {connect,query:async(sql,params)=>(await connect()).query(sql,params)};
}

// Czeka, aż każda operacja stoi na bramce, skończyła albo naprawdę czeka w bazie na blokadę.
async function settle(monitor,ops){
 for(let spin=0;;spin++){
  const running=ops.filter(op=>op.state==='running');
  if(!running.length)return;
  let blocked=0;
  for(const op of running){
   const {rows:[row]}=await monitor.query('SELECT bool_or(cardinality(pg_blocking_pids(p))>0) b FROM unnest($1::int[]) p',[op.pids]);
   if(row.b&&op.state==='running')blocked++;
  }
  // Same zablokowane bez nikogo na bramce = zakleszczenie, które rozwiąże PostgreSQL.
  if(blocked===ops.filter(op=>op.state==='running').length&&ops.some(op=>op.state==='waiting'))return;
  if(spin>5000)throw Error('operations did not settle: '+running.map(op=>op.log.at(-1)).join(' | '));
  await sleep(spin<20?0:2);
 }
}

// Jedno wykonanie. choose(enabled,last) zwraca indeks operacji do puszczenia.
async function execute(pool,monitor,operations,choose){
 const clients=[];
 const ops=operations.map(()=>({state:'running',pids:[],log:[],release:null,outcome:null}));
 const done=operations.map((run,i)=>Promise.resolve()
  .then(()=>run(gatedPool(pool,ops[i],clients)))
  .then(value=>{ops[i].outcome=value??'ok';},error=>{ops[i].outcome='error: '+(error.code==='40P01'?'deadlock':error.message);})
  .finally(()=>{ops[i].state='done';}));
 const trace=[];
 let clean=false;
 try{
  let last=-1;
  for(;;){
   await settle(monitor,ops);
   const enabled=ops.flatMap((op,i)=>op.state==='waiting'?[i]:[]);
   if(!enabled.length){if(ops.every(op=>op.state==='done'))break;await sleep(5);continue;}
   last=choose(enabled,last);
   trace.push({op:last,sql:ops[last].log.at(-1)});
   ops[last].release();
  }
  await Promise.all(done);
  clean=true;
 // Po przerwanym przebiegu połączenie może mieć otwartą transakcję, więc je wyrzucamy.
 }finally{for(const client of clients)client.release(!clean);}
 return {outcomes:ops.map(op=>op.outcome),trace};
}

/**
 * scenario.setup() buduje świeży świat i zwraca {operations:[pool=>Promise], state:()=>Promise<object>}.
 * Wynik przeplotu jest dobry tylko wtedy, gdy wyniki operacji i stan końcowy są takie jak
 * w którymś wykonaniu po kolei, a scenario.invariant(przed,po) nie zgłasza błędu.
 */
export async function explore(pool,monitor,scenario,{preemptions=2,maxSchedules=20000}={}){
 const run=async choose=>{
  const world=await scenario.setup();
  const before=await world.state();
  const result=await execute(pool,monitor,world.operations,choose);
  const after=await world.state();
  return {...result,before,after,key:JSON.stringify([result.outcomes,after])};
 };
 const serial=new Map(),problems=(result,checkSerial)=>{
  const list=[];
  const broken=scenario.invariant?.(result.before,result.after);
  if(broken)list.push(broken);
  if(checkSerial&&!serial.has(result.key))list.push('wynik inny niż przy każdym wykonaniu po kolei');
  return list;
 };
 const size=(await scenario.setup()).operations.length;
 const orders=items=>items.length<2?[items]:items.flatMap(x=>orders(items.filter(y=>y!==x)).map(rest=>[x,...rest]));
 for(const order of orders([...Array(size).keys()])){
  const result=await run(enabled=>order.find(i=>enabled.includes(i)));
  serial.set(result.key,order);
  const found=problems(result,false);
  if(found.length)return {schedules:serial.size,failure:{problems:found,result,serial:[]}};
 }
 // Stos punktów wyboru; każdy przebieg odtwarza prefiks i dalej idzie bez wywłaszczeń.
 const stack=[];let schedules=0;
 for(;;){
  let depth=0,used=0;
  const result=await run((enabled,last)=>{
   if(depth===stack.length){
    const keep=enabled.includes(last);
    const options=keep?[last,...(used<preemptions?enabled.filter(i=>i!==last):[])]:enabled;
    stack.push({options,index:0,keep,last});
   }
   const point=stack[depth++],pick=point.options[point.index];
   if(!enabled.includes(pick))throw Error('replay diverged: the operations are not deterministic');
   if(point.keep&&pick!==last)used++;
   return pick;
  });
  schedules++;
  const found=problems(result,true);
  if(found.length)return {schedules,failure:{problems:found,result,serial:[...serial.keys()]}};
  while(stack.length&&stack.at(-1).index===stack.at(-1).options.length-1)stack.pop();
  if(!stack.length)return {schedules,exhausted:true,outcomes:serial.size};
  if(schedules>=maxSchedules)return {schedules,exhausted:false,outcomes:serial.size};
  stack.at(-1).index++;
 }
}

// Kontrprzykład po ludzku: kto i jakie zapytanie, sąsiednie kroki tej samej operacji zebrane razem.
export function describe(names,{problems,result,serial}){
 const short=sql=>sql.replace(/\s+/g,' ').slice(0,150);
 const lines=['ZŁAMANE: '+problems.join('; '),'Operacje: '+names.map((n,i)=>i+') '+n).join(', '),'Przeplot:'];
 let last=-1;
 for(const {op,sql} of result.trace){
  if(op!==last)lines.push('  ['+op+'] '+names[op]);
  lines.push('        '+short(sql));last=op;
 }
 lines.push('Wyniki operacji: '+JSON.stringify(result.outcomes),'Stan przed: '+JSON.stringify(result.before),'Stan po:    '+JSON.stringify(result.after));
 for(const key of serial)lines.push('Dozwolone (po kolei): '+key);
 return lines.join('\n');
}
