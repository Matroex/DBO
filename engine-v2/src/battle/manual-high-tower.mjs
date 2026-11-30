export const manualTowerTickMs=25;
export const manualTowerGate=565;
export const manualTowerModes={walk:1,attack:2,wave:4};
const bosses=['Kamienny wartownik','Rycerz popiołu','Żelazny dowódca','Czarny paladyn','Władca wieży'];
const target=s=>s.foes.find(foe=>foe.hp>0);
function placeFloor(s,floor){
 const tier=floor+1,guards=3+floor;
 s.floor=floor;s.position=0;s.ready=0;s.combo=0;s.recovery=0;s.meleeUntil=0;s.pending=null;
 s.foes=[...Array.from({length:guards},(_,slot)=>({
  z:115+slot*380/guards,name:slot%2?'Rycerz elity':'Rycerz wieży',
  max:slot%2?28+6*tier:20+5*tier,damage:slot%2?5+tier:4+tier,boss:false
 })),{z:495,name:bosses[floor],max:Math.round((64+10*tier+(floor===4?28:0))*1.2),damage:8+2*tier,boss:true}]
 .map(e=>({...e,hp:e.max,next:null,windup:null}));
}

export function initialManualTower({hp,ki,attack,technique,defense,speed,attackSpeed}){
 const maxHp=Math.max(1,Math.round(hp)),maxKi=Math.max(0,Math.round(ki));
 const s={tick:0,phase:'running',maxHp,maxKi,hp:maxHp,ki:maxKi,kiReady:0,
  basicDamage:Math.max(1,Math.round(9+Math.sqrt(Math.max(0,attack))*1.4)),
  waveDamage:Math.max(1,Math.round(23+Math.sqrt(Math.max(0,technique))*2.4)),
  guard:Math.max(0,defense),
  punchDuration:Math.max(170,Math.round(285/(1+Math.log1p(Math.max(0,speed)/10000)*.12+Math.max(0,attackSpeed)/100)))};
 placeFloor(s,0);
 return s;
}

function beginStrike(s,foe,wave,now){
 if(!foe||now<s.ready||foe.z-s.position>(wave?158:48))return;
 if(wave){
  if(s.ki<25||now<s.kiReady)return;
  s.ki-=25;s.kiReady=now+10000;s.ready=now+685;
  s.pending={slot:s.foes.indexOf(foe),wave,impact:now+430};
  return;
 }
 if(now<s.recovery)return;
 s.combo=(s.combo+1)%4;s.ready=now+s.punchDuration;s.meleeUntil=s.ready;
 if(s.combo===0)s.recovery=s.ready+1000;
 s.pending={slot:s.foes.indexOf(foe),wave,impact:now+Math.round(s.punchDuration*.48)};
}

export function advanceManualTower(s,input){
 if(s.phase!=='running')return null;
 const now=++s.tick*manualTowerTickMs;
 if(input&manualTowerModes.wave)beginStrike(s,target(s),true,now);
 else if(input&manualTowerModes.attack)beginStrike(s,target(s),false,now);
 let defeated=null;
 if(s.pending&&s.pending.impact<=now){
  const {slot,wave}=s.pending,foe=s.foes[slot];
  s.pending=null;
  if(foe.hp>0&&(wave||foe.z-s.position<=48)){
   const strength=wave?s.waveDamage:s.basicDamage;
   foe.hp=Math.max(0,foe.hp-(foe.boss?Math.max(1,Math.round(strength*.92)):strength));
   if(foe.hp===0){
    defeated=foe;
    if(!foe.boss)s.ki=Math.min(s.maxKi,s.ki+10);
   }
  }
 }
 const foe=target(s),goal=foe?foe.z-38:manualTowerGate;
 if(input&manualTowerModes.walk&&s.position<goal&&now>=s.meleeUntil){
  s.position=Math.min(goal,s.position+112*manualTowerTickMs/1000);
 }
 if(foe&&foe.z-s.position<=48){
  foe.next??=now+900;
  if(foe.windup!==null&&now>=foe.windup){
   foe.windup=null;
   s.hp=Math.max(0,s.hp-Math.max(1,Math.round(foe.damage*.9/(1+s.guard/180))));
   if(!s.hp)s.phase='loss';
  }else if(foe.windup===null&&now>=foe.next){
   foe.windup=now+260;foe.next=now+(foe.boss?1140:1450);
  }
 }
 if(!foe&&s.position>=manualTowerGate){
  if(s.floor===4)s.phase='win';
  else{
   s.hp=Math.min(s.maxHp,s.hp+45);s.ki=Math.min(s.maxKi,s.ki+50);
   placeFloor(s,s.floor+1);
  }
 }
 return defeated;
}

export function manualTowerView(s){
 return {tick:s.tick,floor:s.floor+1,position:s.position,hp:s.hp,maxHp:s.maxHp,ki:s.ki,maxKi:s.maxKi,
  foes:s.foes.map(({z,name,hp,max,boss,windup})=>({z,name,hp,max,boss,attacking:windup!==null}))};
}
