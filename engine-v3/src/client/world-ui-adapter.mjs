// UI bridge only; never writes legacy localStorage or calculates rewards.
export function createWorldUiAdapter(session,{render,onError=()=>{}}){
 let closed=false,busy=false;
 function view(){
  const state=session.snapshot(),battle=state?.battle;
  const recovering=session.needsRecovery();
  const running=battle?.status==='running';
  const pending=battle?.status==='finished'&&!battle.lootClaimed&&(battle.pendingLoot?.length??0)>0;
  return {state,busy,recovering,canMove:!closed&&!busy&&!recovering&&!running&&!!state?.position,
   canStart:!closed&&!busy&&!recovering&&!running&&!pending&&!!state?.position,
   canStop:!closed&&!busy&&!recovering&&running,
   canClaim:!closed&&!busy&&!recovering&&pending};
 }
 function publish(){if(!closed)render(view());}
 async function run(method,args=[],allowed){
  if(closed||busy||!allowed(view()))return false;
  busy=true;
  try{publish();await session[method](...args);return true;}
  catch(e){if(!closed)onError(e);return false;}
  finally{busy=false;publish();}
 }
 return {view,recover:()=>run('recover',[],()=>true),
  move:(x,y)=>run('move',[x,y],v=>v.canMove),
  portal:id=>run('portal',[id],v=>v.canMove),
  start:id=>run('start',[id],v=>v.canStart),
  stop:()=>run('stop',[],v=>v.canStop),
  claim:sell=>run('claim',[sell],v=>v.canClaim),
  tick:()=>run('tick',[],v=>!v.recovering&&v.state?.battle?.status==='running'),
  dispose(){closed=true;}
 };
}
