// Browser-side input queue. Only server-confirmed state may mark a climb as cleared.
export class TowerSession {
 // Wieża ma trzy bity wejść; minigry Kaio podnoszą to do czterech.
 maxInput=7;
 constructor(api,{characterId,questId,expectedStep,onState=()=>{}}){
  Object.assign(this,{api,characterId,questId,expectedStep,onState});
  this.session=null;this.queue=[];this.busy=false;this.failed=false;
 }
 async start(){
  if(this.busy)throw Error('climb_busy');
  this.busy=true;this.session=null;this.queue=[];this.failed=false;
  try{
   const {session}=await this.api.climbStart(this.characterId,this.questId,this.expectedStep);
   this.session=session;this.onState(session.state);return session.state;
  }catch(e){this.failed=true;throw e;}finally{this.busy=false;}
 }
 // Kolejka pełna to zawieszone żądanie: okno czeka na serwer, zamiast kończyć grę.
 get full(){return this.queue.length>=100;}
 enqueue(input){
  if(!Number.isInteger(input)||input<0||input>this.maxInput)throw Error('invalid_climb_input');
  if(!this.session||this.session.state.cleared||this.failed||this.full)return false;
  this.queue.push(input);return true;
 }
 // Gdy szczyt wypadł w trakcie wcześniejszej paczki, resztę wysyłamy zaraz po jej powrocie.
 async send(atTop){
  const state=await this.flush();
  return state&&!state.cleared&&atTop()?this.send(atTop):state;
 }
 // Wysyłka co sekundę; między paczkami idzie tylko szczyt i koniec minigry.
 autoSend(send,every=setInterval){return every(()=>{void send();},1000);}
 async flush(){
  if(this.busy||this.failed||!this.session||!this.queue.length||this.session.state.cleared)return null;
  this.busy=true;
  const inputs=this.queue.slice(0,100),previous=this.session;
  try{
   const {session}=await this.api.climbTick(this.characterId,this.questId,this.expectedStep,previous.sessionId,previous.state.tick,inputs);
   if(session.sessionId!==previous.sessionId||session.state.tick<previous.state.tick||session.state.tick>previous.state.tick+inputs.length)throw Error('invalid_climb_response');
   if(!session.state.cleared&&session.state.tick!==previous.state.tick+inputs.length)throw Error('invalid_climb_response');
   this.session=session;this.queue.splice(0,inputs.length);
   if(session.state.cleared)this.queue=[];
   this.onState(session.state);return session.state;
  }catch(e){
   // Never blindly replay a batch after an ambiguous network failure.
   this.failed=true;throw e;
  }finally{this.busy=false;}
 }
}

// Płynny obraz między dwoma krokami fizyki (40 ms). Po strąceniu nie interpolujemy: upadek ma własną animację.
export function towerFrame(previous,next,alpha){
 if(!previous||previous.recoveryUntil!==next.recoveryUntil)return {x:next.x,height:next.height};
 const t=Math.max(0,Math.min(1,alpha));
 return {x:previous.x+(next.x-previous.x)*t,height:previous.height+(next.height-previous.height)*t};
}
