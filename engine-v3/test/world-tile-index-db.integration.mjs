import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {tileRegistry} from '../src/battle/world-presence.mjs';

test('the players-on-the-tile list reads characters through the tile indexes',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const c=await pool.connect();
 try{
  let standing;
  const spy={query:(text,values)=>{if(String(text).includes('character_places'))standing={text,values};return c.query(text,values);}};
  await c.query('BEGIN');
  await tileRegistry(spy,{accountId:randomUUID(),self:{id:randomUUID(),map_id:'tile-index',position_x:40,position_y:70}});
  // Prawie puste tabele planista czytałby w całości; bez skanu sekwencyjnego widać, czy indeks pasuje do zapytania.
  await c.query('SET LOCAL enable_seqscan=off');
  const plan=(await c.query('EXPLAIN '+standing.text,standing.values)).rows.map(r=>r['QUERY PLAN']).join('\n');
  // Sama nazwa nie wystarcza: indeks użyty tylko dla map_id nadal czytałby całą mapę.
  for(const index of ['character_world_location_tile','kwatera_presence_tile'])
   assert.match(plan,new RegExp(index+'[^\\n]*\\n\\s*Index Cond:[^\\n]*floor[^\\n]*floor'),plan);
 }finally{await c.query('ROLLBACK');c.release();await pool.end();}
});
