// Deterministic port of the legacy tower physics. Each input covers one 40 ms tick.
export const TOWER_TICK_MS=40;
export const TOWER_SUMMIT=1400;
export function initialTowerState(){return {x:160,height:0,tick:0,recoveryUntil:0,cleared:false};}
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function advanceTower(state,input){
 if(!Number.isInteger(input)||input<0||input>7)throw Error('invalid_climb_input');
 if(state.cleared)return state;
 const s={...state,tick:state.tick+1},time=s.tick*TOWER_TICK_MS/1000;
 if(s.tick>=s.recoveryUntil){
  s.x=clamp(s.x+(Number(!!(input&4))-Number(!!(input&2)))*5.2,102,218);
  if(input&1)s.height=Math.min(TOWER_SUMMIT,s.height+4.2);
 }
 for(let i=0;i<7;i++){
  const offset=((time*(95+i*12)+i*.43*320)%392)-36;
  const x=i%2?offset:320-offset;
  if(Math.abs(x-s.x)<20&&Math.abs(170+i*175-s.height)<16){
   s.height=0;s.x=160;s.recoveryUntil=s.tick+Math.ceil(450/TOWER_TICK_MS);break;
  }
 }
 s.cleared=s.height>=TOWER_SUMMIT;
 return s;
}
