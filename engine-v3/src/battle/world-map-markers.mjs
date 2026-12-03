const hasCoordinates=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
export const isOnMap=(p,m)=>hasCoordinates(p)&&p.x>=0&&p.y>=0&&p.x<m.sizeX*32&&p.y<m.sizeY*32;
const renderableSize=n=>Number.isFinite(n)&&n>0&&n<=3200;
export function validateMapMarkers(m){
 const npc=m.npc??[];
 if(!Array.isArray(npc)||npc.some(p=>!isOnMap(p,m)))throw Error('invalid_map_npcs');
 // Scenery may extend beyond the map to cover its edges.
 const scenery=m.scenery??[];
 if(!Array.isArray(scenery)||scenery.some(p=>!hasCoordinates(p)||!renderableSize(p.width)||!renderableSize(p.height)))throw Error('invalid_map_scenery');
}
