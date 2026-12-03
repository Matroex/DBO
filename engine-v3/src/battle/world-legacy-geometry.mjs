// Base collision rules from legacy extraBlocked. Native paint overlays are not yet imported.
export function legacyBaseGeometry(map){
 const width=map.sizeX*32,height=map.sizeY*32;
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('invalid_legacy_map');
 const base={width,height,complete:false,blocked:structuredClone(map.extraBlocked??[])};
 if(Array.isArray(map.blocked)){
  base.blocked.push(...structuredClone(map.blocked));return base;
 }
 if(!['forest','mountain','stadium','centralForest','highTowerForest'].includes(map.id))return null;
 // Half-open legacy tile edges represented conservatively as closed rectangles.
 const surround=(l,t,r,b)=>[[0,0,l,height],[r,0,width,height],[l,0,r,t],[l,b,r,height]];
 if(map.id==='stadium')base.blocked.push(...surround(4*32,2*32,7*32,7*32));
 else base.blocked.push(...surround(32,32,width-32,height-32));
 if(map.id==='mountain')base.blocked.push([0,0,14*32,7*32]);
 if(map.id==='forest')base.blocked.push([0,0,width,4*32]);
 if(map.id==='highTowerForest')base.blocked.push([15.6*32,12.25*32,18.4*32,13.35*32]);
 return base;
}
