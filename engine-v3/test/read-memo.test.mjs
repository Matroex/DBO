import test from 'node:test';
import assert from 'node:assert/strict';
import {memoizeReads} from '../src/db/read-memo.mjs';
const fake=()=>{const calls=[];return {calls,release(){return 'released';},query:async(text,values)=>{calls.push(text);return {rows:[{n:calls.length}],rowCount:1,command:'SELECT'};}};};
test('repeated reads in one transaction hit the database once and callers cannot corrupt the memo',async()=>{
 const c=fake(),m=memoizeReads(c);
 const a=await m.query('SELECT data FROM content_definitions WHERE id=$1',['x']);
 a.rows[0].n=99;
 const b=await m.query('SELECT data FROM content_definitions WHERE id=$1',['x']);
 assert.equal(b.rows[0].n,1);assert.equal(c.calls.length,1);
 await m.query('SELECT data FROM content_definitions WHERE id=$1',['y']);assert.equal(c.calls.length,2);
 assert.equal(m.release(),'released');
});
test('a write invalidates only reads of that table and locking or volatile reads are never memoized',async()=>{
 const c=fake(),m=memoizeReads(c);
 await m.query('SELECT level FROM characters WHERE id=$1',[1]);
 await m.query('SELECT data FROM content_definitions WHERE id=$1',[1]);
 await m.query('UPDATE characters SET level=2 WHERE id=$1',[1]);
 await m.query('SELECT level FROM characters WHERE id=$1',[1]);
 await m.query('SELECT data FROM content_definitions WHERE id=$1',[1]);
 assert.deepEqual(c.calls.map(x=>x.split(' ')[0]),['SELECT','SELECT','UPDATE','SELECT']);
 await m.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[1]);await m.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[1]);
 await m.query('SELECT clock_timestamp() AS now FROM characters');await m.query('SELECT clock_timestamp() AS now FROM characters');
 await m.query('SELECT a.x FROM inventory_items a, content_definitions b WHERE a.id=b.id');await m.query('SELECT a.x FROM inventory_items a, content_definitions b WHERE a.id=b.id');
 assert.equal(c.calls.length,10);
 await m.query('SELECT 1');await m.query('SELECT 1');assert.equal(c.calls.length,12);
 await m.query('WITH x AS (SELECT 1) INSERT INTO inventory_items SELECT * FROM x');
 await m.query('SELECT level FROM characters WHERE id=$1',[1]);assert.equal(c.calls.length,14);
});
