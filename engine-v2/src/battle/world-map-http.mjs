import {highTowerDungeon,manualHighTowerDungeonId,dungeonMinimumLevel,hasDungeonCatalog,dungeonEntriesRemaining} from './high-tower-dungeon.mjs';
import {projectWorldVisual} from './world-visual.mjs';
// Read-only public map metadata for the owned character's current map.
export function worldMapHandler(auth,pool,loadMap,movement=null){
 return async(req,path)=>{
  const m=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/world-map$/i.exec(path);if(!m)return null;
  const reply=(status,body)=>({status,body});
  if(req.method!=='GET')return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:'GET'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;if(!account)return reply(401,{error:'unauthorized'});
  const c=await pool.connect();
  try{
   await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
   const {rows:[loc]}=await c.query('SELECT l.map_id FROM characters h LEFT JOIN character_world_location l ON l.character_id=h.id WHERE h.id=$1 AND h.account_id=$2',[m[1],account.id]);
   if(!loc){await c.query('ROLLBACK');return reply(404,{error:'not_found'});}
   const map=loc.map_id?await loadMap(c,loc.map_id):null;
   if(!map){await c.query('COMMIT');return reply(200,{map:null});}
   const {rows:enemies}=await c.query("SELECT d.definition_id AS id,d.data->>'name' AS name,d.data->>'mode' AS mode,d.data->'level' AS level,d.data->'variant' AS variant FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='enemy' AND d.data->>'mapId'=$1 ORDER BY d.definition_id",[map.id]);
   const portals=(map.portals??[]).map(p=>({id:p.portalId||('xy:'+p.x+':'+p.y),to:p.to,x:p.x,y:p.y,...(typeof p.label==='string'&&p.label?{label:p.label}:{})}));
   const encounters=enemies.filter(e=>{const marker=e.mode==='boss'?map.boss:e.mode==='mob'?map.mobs:null;return marker&&(!marker.encounterIds||marker.encounterIds.includes(e.id));});
   const binding=map.mobs?.encounterIds;
   const mobVariants=encounters.filter(e=>e.mode==='mob').sort((a,b)=>binding?binding.indexOf(a.id)-binding.indexOf(b.id):a.variant-b.variant);
   const displayed=[...mobVariants,...encounters.filter(e=>e.mode!=='mob')].map(({id,name,mode,level})=>({id,name,mode,...(Number.isSafeInteger(level)&&level>0?{level}:{})}));
   if(map.id===highTowerDungeon.mapId&&map.dungeon&&await hasDungeonCatalog(c)){
    const availability={mode:highTowerDungeon.mode,requiredLevel:dungeonMinimumLevel,entriesRemaining:await dungeonEntriesRemaining(c,m[1])};
    displayed.push({id:manualHighTowerDungeonId,name:highTowerDungeon.name+' (ręcznie)',...availability},{id:highTowerDungeon.id,name:highTowerDungeon.name+' (automatycznie)',...availability});
   }
   let movementPolicy=null;
   if(movement){const rules=await movement.loadMovementRules(c),pct=await movement.loadMoveSpeedPct(c,m[1]);const pixelsPerSecond=rules.basePixelsPerSecond*(1+pct/100);if(!Number.isFinite(pixelsPerSecond)||pixelsPerSecond<=0)throw Error('invalid_movement_speed');movementPolicy={pixelsPerSecond,maxElapsedMs:movement.maxElapsedMs};}
   const safeArt=value=>typeof value==='string'&&/^assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(png|webp|jpe?g|gif)$/i.test(value)?value:null;
   const marker=(p,kind)=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0&&p.x<map.sizeX*32&&p.y<map.sizeY*32?{kind,x:p.x,y:p.y,label:String(p.label??''),art:safeArt(p.art),...(p.width>0&&p.height>0&&p.width<=3200&&p.height<=3200?{width:p.width,height:p.height,rotation:Number.isFinite(p.rotation)?p.rotation:0}:{}),...(Number.isFinite(p.offsetY)?{offsetY:p.offsetY}:{}),questId:typeof p.questId==='string'?p.questId:null,...(kind==='mob'&&p.interactionBounds?{interactionBounds:p.interactionBounds}:{}),...(Array.isArray(p.source)&&p.source.length===4&&p.source.every(Number.isFinite)?{source:p.source}:{})}:null;
   const markers=[...(map.npc??[]).map(p=>marker(p,'npc')),marker(map.mobs,'mob'),marker(map.boss,'boss'),marker(map.dungeon,'dungeon')].filter(Boolean);
   const visual=projectWorldVisual(map);
   const result={art:safeArt(map.art),markers,...visual,movementPolicy,id:map.id,name:map.name,width:map.sizeX*32,height:map.sizeY*32,geometryApproved:map.geometry?.complete===true,portals,encounters:displayed};
   await c.query('COMMIT');return reply(200,{map:result});
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 };
}
