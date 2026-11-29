// Pure proximity rules from legacy world.js. Map and markers must come from trusted published content.
export function isNearWorldEncounter(map,position,mode){
 if(!map||!position||position.mapId!==map.id||!Number.isFinite(position.x)||!Number.isFinite(position.y))return false;
 const marker=mode==='mob'?map.mobs:mode==='boss'?map.boss:mode==='dungeon'?map.dungeon:null;
 if(!marker||!Number.isFinite(marker.x)||!Number.isFinite(marker.y))return false;
 const x=position.x-marker.x,y=position.y-marker.y;
 if(mode==='mob'&&marker.interactionBounds!=null){
  const {left,right,top,bottom}=marker.interactionBounds;
  return [left,right,top,bottom].every(Number.isFinite)&&left<=right&&top<=bottom&&x>=left&&x<=right&&y>=top&&y<=bottom;
 }
 // Starter encounters use the original tent rectangle and island radius.
 if(mode==='mob'&&map.id==='laguna')return Math.abs(x)<36&&Math.abs(y)<35;
 if(mode==='mob'&&map.id==='island')return Math.hypot(x,y)<52;
 if(mode==='mob'&&map.id==='mountain'){
  const tileX=x/32+17,tileY=y/32+4;
  return tileX>=14.8&&tileX<=18.6&&tileY>=1.4&&tileY<=3.9;
 }
 const radius=mode==='boss'?70:mode==='dungeon'?55:map.id==='highTowerForest'?115:110;
 return Math.hypot(x,y)<radius;
}
