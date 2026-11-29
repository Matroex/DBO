import pg from 'pg';
import {readFile} from 'node:fs/promises';
import {loadWorldMoveSpeedPct,authorizeWorldPortal} from '../src/battle/world-travel-policy.mjs';
import {createPortalResolver} from '../src/battle/world-portal-catalog.mjs';
import {createPublishedWorldCatalog} from '../src/battle/world-published-catalog.mjs';
import {createWorldMapCatalog} from '../src/battle/world-map-catalog.mjs';
import {exportEditableWorld,validateEditableWorld} from '../src/battle/world-map-editor.mjs';
import {once} from 'node:events';
import {makeServer} from '../src/server.mjs';

// Dedicated disposable database only; never use the normal game connection.
const raw=process.env.DBO_WORLD_LAB_DATABASE_URL;
if(process.env.DBO_WORLD_LAB_CONFIRM!=='disposable'||!raw)throw Error('Explicit disposable lab database confirmation required');
const url=new URL(raw);
if(!['postgres:','postgresql:'].includes(url.protocol)||!['127.0.0.1','localhost','[::1]'].includes(url.hostname)||url.pathname!=='/dboidle_world_lab'||url.search||url.hash)throw Error('Lab requires a local dboidle_world_lab database');
const port=Number(process.env.DBO_WORLD_LAB_PORT??'3001');
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid lab port');
const pool=new pg.Pool({connectionString:raw,max:5,connectionTimeoutMillis:3000,statement_timeout:5000});
let server;
try{
 const {rows:[db]}=await pool.query('SELECT current_database() AS name');
 if(db.name!=='dboidle_world_lab')throw Error('Wrong database');
 const migration=await pool.query("SELECT 1 FROM schema_migrations WHERE version IN ('037_world_coordinates','038_world_editor_revisions','039_world_editor_publications','049_content_studio_publication_log','050_character_quest_progress','051_quest_permanent_bonuses','052_character_techniques','053_technique_catalog','062_world_geometry_approvals')");
 if(migration.rowCount!==9)throw Error('Apply lab migrations first');
 // Missing map adapters fail closed; no fake movement in the real API lab.
 const worldTestAdapters={loadMap:(c,id)=>publishedCatalog.loadMap(c,id),movement:{loadGeometry:(c,id)=>publishedCatalog.loadGeometry(c,id),loadMoveSpeedPct:loadWorldMoveSpeedPct,maxElapsedMs:100},portals:{resolvePortal:(c,args)=>portalResolver(c,args)}};
 const pack=JSON.parse(await readFile(new URL('../../data/gm-world-published.json',import.meta.url),'utf8'));
 const initial=validateEditableWorld(await exportEditableWorld(createWorldMapCatalog(pack)));
 const publishedCatalog=createPublishedWorldCatalog(pool,async()=>structuredClone(initial));
 const portalResolver=createPortalResolver({
  loadMaps:c=>publishedCatalog.loadMaps(c),
  loadGeometry:(c,id)=>publishedCatalog.loadGeometry(c,id),
  // Standard legacy portals have no quest gate. Explicit gates must fail closed
  // until a server-side quest policy handles them.
  authorize:async(c,args)=>(await publishedCatalog.loadGeometry(c,args.source.id))?.complete===true&&await authorizeWorldPortal(c,args)
 });
 server=makeServer({pool,worldLab:true,worldTestAdapters,worldEditorInitial:async()=>structuredClone(initial)});
 server.listen(port,'127.0.0.1');await once(server,'listening');
 console.log('World API lab: http://127.0.0.1:'+port+'/world-live-lab');
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close(()=>{void pool.end();}));
}catch(e){server?.close();await pool.end();throw e;}
