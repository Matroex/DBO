export function nearestMapPickup(position,pickups,radius=42){
 if(!position||!Number.isFinite(position.x)||!Number.isFinite(position.y))return null;
 return pickups.filter(p=>p.mapId===position.mapId&&Number.isFinite(p.x)&&Number.isFinite(p.y))
 .map(p=>({p,d:Math.hypot(p.x-position.x,p.y-position.y)}))
 .filter(v=>v.d<=radius).sort((a,b)=>a.d-b.d||a.p.id.localeCompare(b.p.id))[0]?.p??null;
}
export class MapPickupSession{
 constructor(api,characterId){Object.assign(this,{api,characterId});this.position=null;this.pickups=[];this.busy=false;this.disposed=false;}
 async refresh(){
  if(this.disposed||this.busy)return;
  this.busy=true;
  try{
   const position=await this.api.position(this.characterId);
   const {pickups}=await this.api.pickups(this.characterId);
   if(this.disposed)return;
   this.position=position;this.pickups=pickups.filter(p=>p.mapId===position?.mapId);
  }finally{this.busy=false;}
 }
 nearest(){return nearestMapPickup(this.position,this.pickups);}
 async collect(){
  if(this.disposed||this.busy)return null;
  const p=this.nearest();if(!p)return null;
  this.busy=true;
  try{
   const {pickup}=await this.api.pickup(this.characterId,p.id);
   if(!this.disposed)this.pickups=this.pickups.filter(x=>x.id!==p.id);
   return pickup;
  }finally{this.busy=false;}
 }
 dispose(){this.disposed=true;this.position=null;this.pickups=[];}
}
