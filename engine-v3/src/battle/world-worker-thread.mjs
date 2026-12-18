// Walki graczy bez otwartej gry liczymy w osobnym wątku (osobny rdzeń i własne połączenia),
// żeby nie spowalniały zapytań graczy online.
import {parentPort} from 'node:worker_threads';
import pg from 'pg';
import {prepareStatements} from '../db/prepared.mjs';
import {createStagingWorldService} from './world-adapters.mjs';
import {startWorldBattleWorker} from './world-worker.mjs';
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:5,connectionTimeoutMillis:3000,statement_timeout:5000});
pool.on('error',()=>console.error('Database pool error'));
prepareStatements(pool);
const stop=startWorldBattleWorker(pool,createStagingWorldService(pool),{onError:(error,row)=>console.error('World battle settlement failed',row?.id??'',error.message)});
parentPort.once('message',async()=>{await stop();await pool.end();parentPort.close();});
