import test from 'node:test';
import assert from 'node:assert/strict';
import {readdir} from 'node:fs/promises';
import {databaseReady} from '../src/readiness.mjs';
test('readiness requires exact migration compatibility',async()=>{
 const versions=(await readdir(new URL('../migrations/',import.meta.url))).filter(n=>/^\d{3}_[a-z0-9_]+\.sql$/.test(n)).map(n=>n.slice(0,-4));
 const pool=names=>({query:async()=>({rows:names.map(version=>({version}))})});
 assert.ok(versions.length);
 assert.equal(await databaseReady(pool(versions)),true);
 assert.equal(await databaseReady(pool(versions.slice(1))),false);
 assert.equal(await databaseReady(pool([...versions,'999_future'])),false);
 assert.equal(await databaseReady(null),false);
 assert.equal(await databaseReady({query:async()=>{throw Error('offline')}}),false);
});
