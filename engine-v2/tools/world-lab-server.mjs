import pg from 'pg';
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
 const migration=await pool.query("SELECT 1 FROM schema_migrations WHERE version='037_world_coordinates'");
 if(!migration.rowCount)throw Error('Apply lab migrations first');
 // Missing map adapters fail closed; no fake movement in the real API lab.
 const worldTestAdapters={movement:{loadGeometry:async()=>null,loadMoveSpeedPct:async()=>0,maxElapsedMs:100},portals:{resolvePortal:async()=>null}};
 server=makeServer({pool,worldLab:true,worldTestAdapters});
 server.listen(port,'127.0.0.1');await once(server,'listening');
 console.log('World API lab: http://127.0.0.1:'+port+'/world-live-lab');
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close(()=>{void pool.end();}));
}catch(e){server?.close();await pool.end();throw e;}
